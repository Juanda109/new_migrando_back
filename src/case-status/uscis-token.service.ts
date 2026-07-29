import { Injectable, InternalServerErrorException, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

/**
 * Obtiene y cachea en memoria el token OAuth client_credentials de USCIS.
 * Reemplaza la lógica que antes vivía en el frontend (src/api/uscisAuth.ts),
 * donde el client_secret quedaba embebido en el bundle del navegador.
 */
@Injectable()
export class UscisTokenService {
  private readonly logger = new Logger(UscisTokenService.name);
  private cached: CachedToken | null = null;

  constructor(private readonly config: ConfigService) {}

  async getToken(forceRefresh = false): Promise<string> {
    const now = Date.now();

    if (!forceRefresh && this.cached && now < this.cached.expiresAt) {
      return this.cached.accessToken;
    }

    return this.requestNewToken();
  }

  private async requestNewToken(): Promise<string> {
    const base = this.config.get<string>("USCIS_API_BASE");
    const clientId = this.config.get<string>("USCIS_CLIENT_ID");
    const clientSecret = this.config.get<string>("USCIS_CLIENT_SECRET");

    if (!base || !clientId || !clientSecret) {
      throw new InternalServerErrorException(
        "USCIS_API_BASE/USCIS_CLIENT_ID/USCIS_CLIENT_SECRET no están configurados",
      );
    }

    const now = Date.now();

    try {
      const { data } = await axios.post<{ access_token: string; expires_in: string | number }>(
        `${base}/oauth/accesstoken`,
        new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
        }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      );

      const expiresInMs = Number(data.expires_in) * 1000;
      this.cached = {
        accessToken: data.access_token,
        expiresAt: now + expiresInMs,
      };

      return data.access_token;
    } catch (err: any) {
      this.logger.error(`Fallo al obtener token de USCIS: ${err?.message ?? err}`);
      throw new InternalServerErrorException("No se pudo autenticar contra USCIS");
    }
  }
}
