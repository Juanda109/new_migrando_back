import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

/**
 * Tabla propia de migrando-new-back (no compartida con migrando-api-nest-main)
 * — registra cada consulta pública de "Consulta gratis tu caso" que llegó a
 * verificar el teléfono, sin nombre ni correo (el modal no los pide). Sirve
 * como dato analítico/de seguimiento, no como Lead del CRM de ventas.
 */
@Entity({ name: "FREE_CASE_CONSULTATIONS" })
@Index(["phone"])
export class FreeCaseConsultation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 20 })
  phone: string;

  @Column({ length: 10 })
  agency: "uscis" | "corte";

  @Column({ name: "case_number", length: 20 })
  caseNumber: string;

  @Column({ type: "varchar", length: 2, nullable: true })
  country: string;

  @Column({ length: 10 })
  channel: "sms" | "whatsapp";

  @Column({ name: "case_found" })
  caseFound: boolean;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}
