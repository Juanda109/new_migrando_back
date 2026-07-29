import { IsNumberString, Length, Matches } from "class-validator";

export class VerifyPhoneDto {
  @Matches(/^\+[1-9]\d{6,14}$/, { message: "phone debe estar en formato E.164, ej. +15551234567" })
  phone: string;

  @IsNumberString()
  @Length(6, 6)
  code: string;
}
