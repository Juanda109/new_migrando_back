import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FreeCaseConsultation } from "./entities/free-case-consultation.entity";
import { User } from "./entities/user.entity";

/**
 * Se conecta a la MISMA base Postgres/Supabase que usa migrando-api-nest-main
 * (mismas env vars DB_*). synchronize:false siempre — este backend nunca
 * gestiona el esquema COMPARTIDO (USERS), solo lee/escribe filas puntuales
 * ahí. FREE_CASE_CONSULTATIONS sí es propiedad exclusiva de este backend
 * (creada manualmente, ver historial — no hay migraciones automáticas
 * todavía en este repo).
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres",
        host: config.get<string>("DB_HOST"),
        port: parseInt(config.get<string>("DB_PORT") ?? "5432", 10),
        username: config.get<string>("DB_USERNAME"),
        password: config.get<string>("DB_PASSWORD"),
        database: config.get<string>("DB_DATABASE"),
        ssl: config.get<string>("DB_SSL") === "true" ? { rejectUnauthorized: false } : false,
        synchronize: false,
        logging: false,
        entities: [User, FreeCaseConsultation],
        retryAttempts: 2,
        retryDelay: 1000,
      }),
    }),
    TypeOrmModule.forFeature([User, FreeCaseConsultation]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
