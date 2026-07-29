import { IsOptional, IsString, Matches } from "class-validator";

export class EoirCaseStatusDto {
  /** Exactamente 9 dígitos — mismo patrón que validateReceipt() en el frontend para casos de Corte. */
  @IsString()
  @Matches(/^\d{9}$/, {
    message: "alienNumber debe tener exactamente 9 dígitos",
  })
  alienNumber: string;

  /** Token de hCaptcha ya resuelto en el navegador — no se puede resolver server-side. */
  @IsString()
  captchaToken: string;

  @IsOptional()
  @IsString()
  natCode?: string;
}
