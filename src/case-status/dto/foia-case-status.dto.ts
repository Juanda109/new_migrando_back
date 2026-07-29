import { IsString, Matches } from "class-validator";

/** "NRC" + 10 dígitos — mismo patrón que validateReceipt() en el frontend. */
export class FoiaCaseStatusDto {
  @IsString()
  @Matches(/^NRC\d{10}$/, {
    message: "requestNumber debe tener el formato NRC + 10 dígitos",
  })
  requestNumber: string;
}
