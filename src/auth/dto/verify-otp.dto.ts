import { IsNumberString, IsString, Length } from "class-validator";

export class VerifyOtpDto {
  @IsNumberString()
  @Length(6, 6)
  code: string;

  @IsString()
  otpToken: string;
}
