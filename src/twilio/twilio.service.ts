import { Injectable, InternalServerErrorException, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Twilio } from "twilio";

type OtpChannel = "sms" | "whatsapp";

/**
 * Envío/verificación de OTP vía Twilio Verify (no la API de Messages cruda):
 * Twilio genera el código, lo expira, y aplica su propio límite de intentos
 * — no hay que guardar ni validar códigos nosotros mismos.
 */
@Injectable()
export class TwilioService {
  private readonly logger = new Logger(TwilioService.name);
  private client: Twilio | null = null;

  constructor(private readonly config: ConfigService) {}

  /**
   * Perezoso, mismo criterio que SupabaseAuthService/UscisTokenService: la
   * app arranca y sirve el resto de endpoints aunque falten las credenciales
   * de Twilio — solo falla al intentar enviar/verificar un código real.
   */
  private getClient(): Twilio {
    if (this.client) return this.client;

    const accountSid = this.config.get<string>("TWILIO_ACCOUNT_SID");
    const authToken = this.config.get<string>("TWILIO_AUTH_TOKEN");

    if (!accountSid || !authToken) {
      throw new InternalServerErrorException(
        "TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN no están configurados",
      );
    }

    this.client = new Twilio(accountSid, authToken);
    return this.client;
  }

  private getVerifyService() {
    const serviceSid = this.config.get<string>("TWILIO_VERIFY_SERVICE_SID");
    if (!serviceSid) {
      throw new InternalServerErrorException("TWILIO_VERIFY_SERVICE_SID no está configurado");
    }
    return this.getClient().verify.v2.services(serviceSid);
  }

  async sendVerification(phone: string, channel: OtpChannel): Promise<void> {
    const verifyService = this.getVerifyService();
    try {
      await verifyService.verifications.create({ to: phone, channel });
    } catch (error) {
      this.logger.error(`Error enviando verificación por ${channel}`, error);
      throw new InternalServerErrorException("No se pudo enviar el código de verificación");
    }
  }

  /** true si Twilio marca el código como "approved" para ese teléfono. */
  async checkVerification(phone: string, code: string): Promise<boolean> {
    const verifyService = this.getVerifyService();
    try {
      const check = await verifyService.verificationChecks.create({ to: phone, code });
      return check.status === "approved";
    } catch (error) {
      // Twilio responde 404 si no hay ninguna verificación pendiente para ese
      // teléfono (ya se usó, expiró, o nunca se envió) — no es un error de
      // nuestro lado, es "código inválido".
      this.logger.warn(`Verificación no encontrada o inválida para ${phone}`, error);
      return false;
    }
  }
}
