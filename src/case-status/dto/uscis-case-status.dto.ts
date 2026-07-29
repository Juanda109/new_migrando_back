import { IsString, Matches } from "class-validator";

/** 3 letras + 10 dígitos, ej. MSC1234567890 — mismo patrón que validateReceipt() en el frontend. */
export class UscisCaseStatusDto {
  @IsString()
  @Matches(/^[A-Z]{3}\d{10}$/, {
    message: "receiptNumber debe tener el formato de 3 letras + 10 dígitos (ej. MSC1234567890)",
  })
  receiptNumber: string;
}
