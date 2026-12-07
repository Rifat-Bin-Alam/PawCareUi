import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { MedicalRecordsService } from './medical-records.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('medical-records')
@UseGuards(AuthGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(
    private readonly medicalRecordsService: MedicalRecordsService,
  ) {}

  @Post()
  @Roles(UserRole.VETERINARIAN)
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateMedicalRecordDto,
  ) {
    return this.medicalRecordsService.create(getAuthUserId(req), dto);
  }

  @Get('my')
  @Roles(UserRole.VETERINARIAN)
  findMyRecords(@Req() req: AuthenticatedRequest) {
    return this.medicalRecordsService.findAllByVeterinarian(
      getAuthUserId(req),
    );
  }

  @Get('vet/patients')
  @Roles(UserRole.VETERINARIAN)
  findAssignedPatients(@Req() req: AuthenticatedRequest) {
    return this.medicalRecordsService.findAssignedPatientsForVet(
      getAuthUserId(req),
    );
  }

  @Get('owner/all')
  @Roles(UserRole.PET_OWNER)
  findOwnerAll(@Req() req: AuthenticatedRequest) {
    return this.medicalRecordsService.findAllByOwner(getAuthUserId(req));
  }

  // Strictly restricted to owning PET_OWNER or assigned VETERINARIAN (never SERVICE_STAFF).
  @Get('pet/:petId')
  @Roles(UserRole.PET_OWNER, UserRole.VETERINARIAN)
  findByPet(
    @Param('petId', ParseIntPipe) petId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.medicalRecordsService.findAllByPetForUser(
      petId,
      getAuthUserId(req),
      (req.user?.role ?? UserRole.PET_OWNER) as UserRole,
    );
  }
}
