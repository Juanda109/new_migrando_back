import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../database/entities/user.entity";
import { TwilioModule } from "../twilio/twilio.module";
import { AuthConfig } from "./auth.config";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { JwtStrategy } from "./jwt.strategy";
import { SupabaseAuthService } from "./supabase-auth.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    PassportModule.register({ defaultStrategy: "jwt" }),
    // Firma/verifica el otpToken propio de register()/verifyOtp() — sin
    // secreto por defecto porque AuthService pasa OTP_TOKEN_SECRET en cada
    // llamada (signAsync/verifyAsync), no un secreto fijo del módulo.
    JwtModule.register({}),
    TwilioModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, SupabaseAuthService, AuthConfig, JwtStrategy, JwtAuthGuard],
  exports: [JwtAuthGuard, AuthConfig],
})
export class AuthModule {}
