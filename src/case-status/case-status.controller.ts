import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { TwilioService } from "../twilio/twilio.service";
import { CaseStatusService } from "./case-status.service";
import { SendVerificationDto } from "./dto/send-verification.dto";
import { UscisCaseStatusDto } from "./dto/uscis-case-status.dto";
import { FoiaCaseStatusDto } from "./dto/foia-case-status.dto";
import { EoirCaseStatusDto } from "./dto/eoir-case-status.dto";
import { LogConsultationDto } from "./dto/log-consultation.dto";
import { VerifyPhoneDto } from "./dto/verify-phone.dto";

/**
 * Endpoints públicos (sin login) que reemplazan las llamadas directas del
 * frontend a USCIS/FOIA/EOIR. Rate-limit de 10 req/min por IP, mismo patrón
 * que PublicLeadsController en migrando-api-nest.
 */
@Controller({ path: "case-status", version: "1" })
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class CaseStatusController {
  constructor(
    private readonly service: CaseStatusService,
    private readonly twilioService: TwilioService,
  ) {}

  @Post("uscis")
  @HttpCode(HttpStatus.OK)
  getUscis(@Body() dto: UscisCaseStatusDto) {
    return this.service.getUscisCaseStatus(dto);
  }

  @Post("foia")
  @HttpCode(HttpStatus.OK)
  getFoia(@Body() dto: FoiaCaseStatusDto) {
    return this.service.getFoiaCaseStatus(dto);
  }

  @Post("eoir")
  @HttpCode(HttpStatus.OK)
  getEoir(@Body() dto: EoirCaseStatusDto) {
    return this.service.getEoirCaseInfo(dto);
  }

  /**
   * Verificación de teléfono para el modal público "Consulta gratis tu caso"
   * (new_migrando_front). No crea ninguna cuenta ni token de sesión — es solo
   * una puerta de confianza/anti-abuso antes de mostrar el resultado, igual
   * de pública que el resto de este controller.
   */
  @Post("send-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  sendVerification(@Body() dto: SendVerificationDto) {
    return this.twilioService
      .sendVerification(dto.phone, dto.channel)
      .then(() => ({ message: "Código enviado" }));
  }

  @Post("verify-phone")
  @HttpCode(HttpStatus.OK)
  async verifyPhone(@Body() dto: VerifyPhoneDto) {
    const verified = await this.twilioService.checkVerification(dto.phone, dto.code);
    return { verified };
  }

  /** Registro analítico best-effort de una consulta completada (ver ConsultaModal.tsx). */
  @Post("log-consultation")
  @HttpCode(HttpStatus.OK)
  logConsultation(@Body() dto: LogConsultationDto) {
    return this.service.logConsultation(dto);
  }
}
