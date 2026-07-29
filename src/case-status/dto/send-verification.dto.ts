import { IsIn, Matches } from "class-validator";

export class SendVerificationDto {
  @Matches(/^\+[1-9]\d{6,14}$/, { message: "phone debe estar en formato E.164, ej. +15551234567" })
  phone: string;

  @IsIn(["sms", "whatsapp"])
  channel: "sms" | "whatsapp";
}
