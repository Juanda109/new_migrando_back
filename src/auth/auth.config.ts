import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/**
 * Supabase expone un JWKS en `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`
 * (llaves de firma asimétricas ECC P-256 / ES256). El "audience" de los JWT
 * de sesión de Supabase es siempre el string fijo "authenticated" (no es un
 * client id por proyecto). Mismo criterio que
 * libs/auth/src/auth/auth.config.ts en migrando-api-nest-main.
 */
@Injectable()
export class AuthConfig {
  public readonly authority: string;
  public readonly clientId = "authenticated";

  constructor(config: ConfigService) {
    this.authority = `${config.get<string>("SUPABASE_URL")}/auth/v1`;
  }
}
