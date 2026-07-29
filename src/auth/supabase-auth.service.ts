import { Injectable, InternalServerErrorException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
// `import WebSocket from "ws"` compilaría a `require("ws").default` bajo
// "module": "commonjs" sin esModuleInterop, y el paquete "ws" exporta la
// clase directamente (`export =`) — quedaría `undefined` en runtime.
// `import X = require(...)` es la forma correcta de consumir un módulo
// `export =` en TS sin esModuleInterop. Mismo workaround que usa
// migrando-api-nest-main (libs/cognito/src/cognito.service.ts): supabase-js
// inicializa un RealtimeClient de forma eager en el constructor aunque
// solo usemos Auth, y Node no trae WebSocket nativo en esta versión.
import WebSocket = require("ws");

export interface SupabaseLoginResult {
  supabaseUserId: string;
  accessToken: string;
}

@Injectable()
export class SupabaseAuthService {
  private client: SupabaseClient | null = null;

  constructor(private readonly config: ConfigService) {}

  /**
   * Creado de forma perezosa (no en el constructor) para que la app pueda
   * arrancar y servir el resto de endpoints (ej. case-status) aun cuando
   * SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY todavía no estén configurados —
   * mismo criterio que UscisTokenService con las credenciales de USCIS.
   */
  private getClient(): SupabaseClient {
    if (this.client) return this.client;

    const url = this.config.get<string>("SUPABASE_URL");
    const serviceRoleKey = this.config.get<string>("SUPABASE_SERVICE_ROLE_KEY");

    if (!url || !serviceRoleKey) {
      throw new InternalServerErrorException(
        "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY no están configurados",
      );
    }

    this.client = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      realtime: { transport: WebSocket as any },
    });
    return this.client;
  }

  /** Crea el usuario en Supabase Auth con la contraseña real elegida al registrarse. */
  async createUser(email: string, password: string, phone: string): Promise<string> {
    const { data, error } = await this.getClient().auth.admin.createUser({
      email,
      password,
      phone,
      email_confirm: true,
      phone_confirm: true,
    });

    if (error || !data.user) {
      throw new InternalServerErrorException(error?.message || "No se pudo crear el usuario");
    }

    return data.user.id;
  }

  async login(email: string, password: string): Promise<SupabaseLoginResult> {
    const { data, error } = await this.getClient().auth.signInWithPassword({ email, password });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedException("Credenciales inválidas");
    }

    return {
      supabaseUserId: data.user.id,
      accessToken: data.session.access_token,
    };
  }
}
