import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

/**
 * Exige un JWT de sesión de Supabase válido (ver JwtStrategy). A diferencia
 * de JwtAuthGuard en migrando-api-nest-main, este backend no tiene
 * @AllowedGroups/roles — solo lee la tabla USERS, no GROUPS/USER_GROUPS —
 * así que basta con la verificación estándar de passport-jwt.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
