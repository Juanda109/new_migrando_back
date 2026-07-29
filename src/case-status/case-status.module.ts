import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FreeCaseConsultation } from "../database/entities/free-case-consultation.entity";
import { TwilioModule } from "../twilio/twilio.module";
import { CaseStatusController } from "./case-status.controller";
import { CaseStatusService } from "./case-status.service";
import { UscisTokenService } from "./uscis-token.service";

@Module({
  imports: [TwilioModule, TypeOrmModule.forFeature([FreeCaseConsultation])],
  controllers: [CaseStatusController],
  providers: [CaseStatusService, UscisTokenService],
})
export class CaseStatusModule {}
