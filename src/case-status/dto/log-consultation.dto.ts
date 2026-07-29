import { IsBoolean, IsIn, IsOptional, IsString, Matches, MinLength } from "class-validator";

export class LogConsultationDto {
  @Matches(/^\+[1-9]\d{6,14}$/, { message: "phone debe estar en formato E.164, ej. +15551234567" })
  phone: string;

  @IsIn(["uscis", "corte"])
  agency: "uscis" | "corte";

  @IsString()
  @MinLength(1)
  caseNumber: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsIn(["sms", "whatsapp"])
  channel: "sms" | "whatsapp";

  @IsBoolean()
  caseFound: boolean;
}
