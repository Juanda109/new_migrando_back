import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/**
 * Subconjunto de la tabla USERS de migrando-api-nest. Este backend no migra
 * ni altera ese esquema (`synchronize: false` siempre), pero sí escribe
 * filas nuevas desde el flujo de registro (`AuthService.verifyOtp`) además
 * de leerlas para login/perfil — de ahí `typeId`/`statusId`/`hasCustomPassword`,
 * necesarias para satisfacer las constraints de la tabla real (`type_id` es
 * NOT NULL). Ver AuthService para los valores usados (Individual/Activo).
 */
@Entity({ name: "USERS" })
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true, name: "sub_cognito_id" })
  subCognitoId: string;

  @Column({ nullable: false })
  name: string;

  @Column({ nullable: false })
  email: string;

  @Column({ nullable: false, name: "phone_number" })
  phoneNumber: string;

  @Column({ nullable: true, name: "date_registered" })
  dateRegistered: Date;

  @Column({ name: "type_id" })
  typeId: number;

  @Column({ name: "status_id", nullable: true })
  statusId: number;

  @Column({ name: "has_custom_password", default: true })
  hasCustomPassword: boolean;
}
