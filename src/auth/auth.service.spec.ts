import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { AuthService } from "./auth.service";
import { SupabaseAuthService } from "./supabase-auth.service";
import { TwilioService } from "../twilio/twilio.service";
import { User } from "../database/entities/user.entity";

const OTP_TOKEN_SECRET = "test-secret";

describe("AuthService", () => {
  let service: AuthService;
  let userRepository: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let supabaseAuth: { login: jest.Mock; createUser: jest.Mock };
  let twilioService: { sendVerification: jest.Mock; checkVerification: jest.Mock };

  const dbUser: User = {
    id: 42,
    subCognitoId: "supabase-uuid-1",
    name: "Ana Torres",
    email: "ana@example.com",
    phoneNumber: "+15551234567",
    dateRegistered: new Date("2024-01-15T00:00:00.000Z"),
    typeId: 7,
    statusId: 1,
    hasCustomPassword: true,
  };

  beforeEach(async () => {
    userRepository = {
      findOne: jest.fn(),
      create: jest.fn((data) => data),
      save: jest.fn((data) => ({ id: 99, ...data })),
    };
    supabaseAuth = { login: jest.fn(), createUser: jest.fn() };
    twilioService = { sendVerification: jest.fn(), checkVerification: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: SupabaseAuthService, useValue: supabaseAuth },
        { provide: TwilioService, useValue: twilioService },
        JwtService,
        { provide: ConfigService, useValue: { get: () => OTP_TOKEN_SECRET } },
        { provide: getRepositoryToken(User), useValue: userRepository },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe("login", () => {
    it("returns the mapped user profile and the Supabase access token when the user exists", async () => {
      supabaseAuth.login.mockResolvedValue({
        supabaseUserId: "supabase-uuid-1",
        accessToken: "jwt-token",
      });
      userRepository.findOne.mockResolvedValue(dbUser);

      const result = await service.login("ana@example.com", "s3cret");

      expect(supabaseAuth.login).toHaveBeenCalledWith("ana@example.com", "s3cret");
      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: { subCognitoId: "supabase-uuid-1" },
      });
      expect(result).toEqual({
        user: {
          id: "42",
          name: "Ana Torres",
          email: "ana@example.com",
          phone: "+15551234567",
          avatarInitial: "A",
          createdAt: "2024-01-15T00:00:00.000Z",
        },
        token: "jwt-token",
      });
    });

    it("throws UnauthorizedException when Supabase authenticates but there is no matching USERS row", async () => {
      supabaseAuth.login.mockResolvedValue({
        supabaseUserId: "supabase-uuid-orphan",
        accessToken: "jwt-token",
      });
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.login("ghost@example.com", "s3cret")).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("getMe", () => {
    it("returns the mapped user profile for a known Supabase user id", async () => {
      userRepository.findOne.mockResolvedValue(dbUser);

      const result = await service.getMe("supabase-uuid-1");

      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: { subCognitoId: "supabase-uuid-1" },
      });
      expect(result).toEqual({
        id: "42",
        name: "Ana Torres",
        email: "ana@example.com",
        phone: "+15551234567",
        avatarInitial: "A",
        createdAt: "2024-01-15T00:00:00.000Z",
      });
    });

    it("throws UnauthorizedException when the JWT subject has no matching USERS row", async () => {
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.getMe("unknown-supabase-uuid")).rejects.toThrow(UnauthorizedException);
    });
  });

  describe("register", () => {
    const registerDto = {
      name: "Carlos Ruiz",
      email: "carlos@example.com",
      phone: "+15559876543",
      password: "s3cretpw!",
      verificationChannel: "sms" as const,
    };

    it("triggers a Twilio Verify send and returns a signed otpToken when the email/phone are available", async () => {
      userRepository.findOne.mockResolvedValue(null);

      const result = await service.register(registerDto);

      expect(twilioService.sendVerification).toHaveBeenCalledWith(registerDto.phone, "sms");
      expect(result.message).toBe("Código enviado");
      expect(typeof result.otpToken).toBe("string");
    });

    it("throws ConflictException when the email or phone is already registered", async () => {
      userRepository.findOne.mockResolvedValue(dbUser);

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      expect(twilioService.sendVerification).not.toHaveBeenCalled();
    });
  });

  describe("verifyOtp", () => {
    const registerDto = {
      name: "Carlos Ruiz",
      email: "carlos@example.com",
      phone: "+15559876543",
      password: "s3cretpw!",
      verificationChannel: "whatsapp" as const,
    };

    it("creates the Supabase user + USERS row and returns a session when Twilio approves the code", async () => {
      userRepository.findOne.mockResolvedValue(null);
      const { otpToken } = await service.register(registerDto);

      twilioService.checkVerification.mockResolvedValue(true);
      supabaseAuth.createUser.mockResolvedValue("new-supabase-uuid");
      supabaseAuth.login.mockResolvedValue({
        supabaseUserId: "new-supabase-uuid",
        accessToken: "jwt-token",
      });

      const result = await service.verifyOtp({ code: "654321", otpToken });

      expect(twilioService.checkVerification).toHaveBeenCalledWith(registerDto.phone, "654321");
      expect(supabaseAuth.createUser).toHaveBeenCalledWith(
        registerDto.email,
        registerDto.password,
        registerDto.phone,
      );
      expect(userRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          name: registerDto.name,
          email: registerDto.email,
          phoneNumber: registerDto.phone,
          subCognitoId: "new-supabase-uuid",
          typeId: 7,
          statusId: 1,
          hasCustomPassword: true,
        }),
      );
      expect(result).toEqual({
        user: expect.objectContaining({ email: registerDto.email }),
        token: "jwt-token",
      });
    });

    it("throws UnauthorizedException for a tampered or expired otpToken", async () => {
      await expect(
        service.verifyOtp({ code: "111111", otpToken: "not-a-real-token" }),
      ).rejects.toThrow(UnauthorizedException);
      expect(twilioService.checkVerification).not.toHaveBeenCalled();
    });

    it("throws BadRequestException when Twilio doesn't approve the code", async () => {
      userRepository.findOne.mockResolvedValue(null);
      const { otpToken } = await service.register(registerDto);

      twilioService.checkVerification.mockResolvedValue(false);

      await expect(service.verifyOtp({ code: "000000", otpToken })).rejects.toThrow(
        "Código inválido o expirado",
      );
      expect(supabaseAuth.createUser).not.toHaveBeenCalled();
    });
  });
});
