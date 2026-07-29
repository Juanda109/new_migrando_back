import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Request } from "express";
import { passportJwtSecret } from "jwks-rsa";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AuthConfig } from "./auth.config";

const jwtExtractor = (req: Request) =>
  req.headers.authorization ? ExtractJwt.fromAuthHeaderAsBearerToken()(req) : null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(authConfig: AuthConfig) {
    super({
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 5,
        jwksUri: `${authConfig.authority}/.well-known/jwks.json`,
      }),
      jwtFromRequest: jwtExtractor,
      audience: authConfig.clientId,
      issuer: authConfig.authority,
      algorithms: ["ES256"],
    });
  }

  public async validate(payload: any) {
    if (!payload.sub) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}
