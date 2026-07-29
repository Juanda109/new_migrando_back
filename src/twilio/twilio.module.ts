import { Module } from "@nestjs/common";
import { TwilioService } from "./twilio.service";

/**
 * Compartido por AuthModule (OTP de registro) y CaseStatusModule (OTP de
 * verificación de teléfono en la consulta pública de caso) — un solo cliente
 * de Twilio Verify para ambos flujos.
 */
@Module({
  providers: [TwilioService],
  exports: [TwilioService],
})
export class TwilioModule {}
