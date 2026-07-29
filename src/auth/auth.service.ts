import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../database/entities/user.entity";
import { RegisterDto } from "./dto/register.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";
import { decryptPassword, encryptPassword } from "./pending-registration.util";
import { SupabaseAuthService } from "./supabase-auth.service";
import { TwilioService } from "../twilio/twilio.service";

export interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    avatarInitial: string;
    createdAt: string;
  };
  token: string;
}

/**
 * IDs de VALUES_DEFINITIONS en la base compartida (confirmados por consulta
 * directa, no adivinados): tipo "Individual" (value_definition '010', grupo
 * "user types") y estado "Activo" (value_definition '010', grupo "user
 * status"). Este backend no gestiona ese catálogo, solo referencia los IDs
 * que ya existen.
 */
const INDIVIDUAL_TYPE_ID = 7;
const ACTIVE_STATUS_ID = 1;

const OTP_TOKEN_TTL = "10m";

interface PendingRegistrationPayload {
  name: string;
  email: string;
  phone: string;
  passwordEnc: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly supabaseAuth: SupabaseAuthService,
    private readonly twilioService: TwilioService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async login(email: string, password: string): Promise<AuthResponse> {
    const { supabaseUserId, accessToken } = await this.supabaseAuth.login(email, password);

    const user = await this.findUserBySupabaseId(supabaseUserId);

    return {
      user: this.toAuthUser(user),
      token: accessToken,
    };
  }

  async getMe(supabaseUserId: string): Promise<AuthResponse["user"]> {
    const user = await this.findUserBySupabaseId(supabaseUserId);
    return this.toAuthUser(user);
  }

  async register(dto: RegisterDto): Promise<{ otpToken: string; message: string }> {
    await this.assertEmailAndPhoneAvailable(dto.email, dto.phone);

    await this.twilioService.sendVerification(dto.phone, dto.verificationChannel);

    const otpTokenSecret = this.config.get<string>("OTP_TOKEN_SECRET") ?? "";
    const payload: PendingRegistrationPayload = {
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      passwordEnc: encryptPassword(dto.password, otpTokenSecret),
    };
    const otpToken = await this.jwtService.signAsync(payload, {
      secret: otpTokenSecret,
      expiresIn: OTP_TOKEN_TTL,
    });

    return { otpToken, message: "Código enviado" };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResponse> {
    const otpTokenSecret = this.config.get<string>("OTP_TOKEN_SECRET") ?? "";

    let payload: PendingRegistrationPayload;
    try {
      payload = await this.jwtService.verifyAsync(dto.otpToken, { secret: otpTokenSecret });
    } catch {
      throw new UnauthorizedException("Token de registro inválido o expirado");
    }

    const approved = await this.twilioService.checkVerification(payload.phone, dto.code);
    if (!approved) {
      throw new BadRequestException("Código inválido o expirado");
    }

    await this.assertEmailAndPhoneAvailable(payload.email, payload.phone);

    const password = decryptPassword(payload.passwordEnc, otpTokenSecret);
    const subCognitoId = await this.supabaseAuth.createUser(payload.email, password, payload.phone);

    const newUser = await this.userRepository.save(
      this.userRepository.create({
        name: payload.name,
        email: payload.email,
        phoneNumber: payload.phone,
        subCognitoId,
        typeId: INDIVIDUAL_TYPE_ID,
        statusId: ACTIVE_STATUS_ID,
        hasCustomPassword: true,
        dateRegistered: new Date(),
      }),
    );

    const { accessToken } = await this.supabaseAuth.login(payload.email, password);

    return {
      user: this.toAuthUser(newUser),
      token: accessToken,
    };
  }

  private async assertEmailAndPhoneAvailable(email: string, phone: string): Promise<void> {
    const existing = await this.userRepository.findOne({
      where: [{ email }, { phoneNumber: phone }],
    });
    if (existing) {
      throw new ConflictException("Ya existe una cuenta con ese correo o teléfono");
    }
  }

  private async findUserBySupabaseId(supabaseUserId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { subCognitoId: supabaseUserId },
    });

    if (!user) {
      throw new UnauthorizedException("Usuario no registrado en el sistema");
    }

    return user;
  }

  private toAuthUser(user: User): AuthResponse["user"] {
    return {
      id: String(user.id),
      name: user.name,
      email: user.email,
      phone: user.phoneNumber,
      avatarInitial: (user.name?.charAt(0) || "?").toUpperCase(),
      createdAt: (user.dateRegistered ?? new Date(0)).toISOString(),
    };
  }
}
