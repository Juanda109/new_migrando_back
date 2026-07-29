import { IsEmail, IsIn, IsString, Matches, MinLength } from "class-validator";

export class RegisterDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEmail()
  email: string;

  @Matches(/^\+[1-9]\d{6,14}$/, { message: "phone debe estar en formato E.164, ej. +15551234567" })
  phone: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsIn(["sms", "whatsapp"])
  verificationChannel: "sms" | "whatsapp";
}
