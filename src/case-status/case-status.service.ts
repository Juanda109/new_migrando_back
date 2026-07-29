import { HttpException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import axios from "axios";
import { Repository } from "typeorm";
import { FreeCaseConsultation } from "../database/entities/free-case-consultation.entity";
import { UscisTokenService } from "./uscis-token.service";
import { UscisCaseStatusDto } from "./dto/uscis-case-status.dto";
import { FoiaCaseStatusDto } from "./dto/foia-case-status.dto";
import { EoirCaseStatusDto } from "./dto/eoir-case-status.dto";
import { LogConsultationDto } from "./dto/log-consultation.dto";

/**
 * Proxea las 3 consultas de estado de caso que antes se hacían directo desde
 * el navegador (src/api/uscisCaseStatus.ts en migrando-client-react):
 *   - USCIS  (OAuth client_credentials + /case-status/:receipt)
 *   - FOIA   (mismo token + /first-case-sbox/case-status)
 *   - EOIR   (API pública de EOIR/DOJ, con hCaptcha resuelto en el frontend)
 *
 * El client_secret de USCIS y el header Referer hacia EOIR ahora viven solo
 * aquí, del lado del servidor.
 */
@Injectable()
export class CaseStatusService {
  private readonly logger = new Logger(CaseStatusService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly uscisToken: UscisTokenService,
    @InjectRepository(FreeCaseConsultation)
    private readonly consultationRepository: Repository<FreeCaseConsultation>,
  ) {}

  /** Registro analítico de "Consulta gratis tu caso" — no es un Lead del CRM. */
  async logConsultation(dto: LogConsultationDto): Promise<{ logged: true }> {
    await this.consultationRepository.save(
      this.consultationRepository.create({
        phone: dto.phone,
        agency: dto.agency,
        caseNumber: dto.caseNumber,
        country: dto.country,
        channel: dto.channel,
        caseFound: dto.caseFound,
      }),
    );
    return { logged: true };
  }

  async getUscisCaseStatus(dto: UscisCaseStatusDto): Promise<unknown> {
    const base = this.config.get<string>("USCIS_API_BASE");
    return this.fetchWithTokenRetry((token) =>
      axios.get(`${base}/case-status/${dto.receiptNumber}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
  }

  async getFoiaCaseStatus(dto: FoiaCaseStatusDto): Promise<unknown> {
    const base = this.config.get<string>("USCIS_API_BASE");
    return this.fetchWithTokenRetry((token) =>
      axios.get(
        `${base}/first-case-sbox/case-status?caseControlNumber=${encodeURIComponent(
          dto.requestNumber,
        )}`,
        { headers: { Authorization: `Bearer ${token}` } },
      ),
    );
  }

  async getEoirCaseInfo(dto: EoirCaseStatusDto): Promise<unknown> {
    const endpoint = this.config.get<string>("EOIR_BASE_URL");
    const referer = this.config.get<string>("EOIR_REFERER");

    const params = new URLSearchParams({
      alienNumber: dto.alienNumber,
      languageCode: "ES",
    });
    if (dto.natCode) {
      params.append("natCode", dto.natCode);
    }

    try {
      const { data } = await axios.get(`${endpoint}?${params.toString()}`, {
        headers: {
          accept: "*/*",
          "accept-language": "es-ES,es;q=0.9,en;q=0.8",
          "captcha-token": dto.captchaToken,
          referer,
        },
      });
      return data;
    } catch (err: any) {
      throw this.toHttpException(err, "Error al consultar el caso en EOIR");
    }
  }

  /** Reintenta una vez con un token nuevo si el primer intento devuelve 401. */
  private async fetchWithTokenRetry(
    call: (token: string) => Promise<{ data: unknown }>,
  ): Promise<unknown> {
    const token = await this.uscisToken.getToken();

    try {
      const { data } = await call(token);
      return data;
    } catch (err: any) {
      if (err?.response?.status === 401) {
        const freshToken = await this.uscisToken.getToken(true);
        try {
          const { data } = await call(freshToken);
          return data;
        } catch (retryErr: any) {
          throw this.toHttpException(retryErr, "Error al consultar el caso");
        }
      }
      throw this.toHttpException(err, "Error al consultar el caso");
    }
  }

  private toHttpException(err: any, fallbackMessage: string): HttpException {
    const status = err?.response?.status ?? 500;
    const message = err?.response?.data?.message ?? fallbackMessage;
    this.logger.warn(`Consulta fallida (${status}): ${message}`);
    return new HttpException(message, status);
  }
}
