import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AvailabilityService } from './availability.service';

import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { AvailabilityQueryDto } from './dto/availability-query.dto';

import { CreateAvailabilityExceptionDto } from './dto/create-availability-exception.dto';
import { UpdateAvailabilityExceptionDto } from './dto/update-availability-exception.dto';
import {
  CreateTimeSlotDto,
  UpdateTimeSlotStatusDto,
} from './dto/time-slot.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('availability')
export class AvailabilityController {
  constructor(
    private readonly availabilityService: AvailabilityService,
  ) {}

  // PUBLIC: GET AVAILABLE HH:mm SLOTS FOR SERVICE & DATE
  @Get('slots')
  async getAvailableSlots(@Query() query: AvailabilityQueryDto) {
    return this.availabilityService.getAvailableSlots(
      query.serviceId,
      query.date,
    );
  }

  // PUBLIC: GET OPEN FUTURE EXPLICIT TIME SLOTS FOR A SERVICE
  @Get('time-slots')
  async getPublicTimeSlots(
    @Query('serviceId', ParseIntPipe) serviceId: number,
    @Query('date') date?: string,
  ) {
    return this.availabilityService.findPublicOpenTimeSlots(serviceId, date);
  }

  // CREATE WEEKLY SCHEDULE
  @Post('schedule')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async createSchedule(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateAvailabilityDto,
  ) {
    return this.availabilityService.createSchedule(
      getAuthUserId(request),
      dto,
    );
  }

  // GET MY WEEKLY SCHEDULE
  @Get('my-schedule')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async findMySchedule(@Req() request: AuthenticatedRequest) {
    return this.availabilityService.findMySchedule(getAuthUserId(request));
  }

  // UPDATE WEEKLY SCHEDULE
  @Patch('schedule/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async updateSchedule(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) scheduleId: number,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.availabilityService.updateSchedule(
      getAuthUserId(request),
      scheduleId,
      dto,
    );
  }

  // DELETE WEEKLY SCHEDULE
  @Delete('schedule/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async deleteSchedule(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) scheduleId: number,
  ) {
    return this.availabilityService.deleteSchedule(
      getAuthUserId(request),
      scheduleId,
    );
  }

  // CREATE DATE-SPECIFIC EXCEPTION
  @Post('exceptions')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async createException(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateAvailabilityExceptionDto,
  ) {
    return this.availabilityService.createException(
      getAuthUserId(request),
      dto,
    );
  }

  // GET MY DATE-SPECIFIC EXCEPTIONS
  @Get('my-exceptions')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async findMyExceptions(@Req() request: AuthenticatedRequest) {
    return this.availabilityService.findMyExceptions(getAuthUserId(request));
  }

  // UPDATE DATE-SPECIFIC EXCEPTION
  @Patch('exceptions/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async updateException(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) exceptionId: number,
    @Body() dto: UpdateAvailabilityExceptionDto,
  ) {
    return this.availabilityService.updateException(
      getAuthUserId(request),
      exceptionId,
      dto,
    );
  }

  // DELETE DATE-SPECIFIC EXCEPTION
  @Delete('exceptions/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async deleteException(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) exceptionId: number,
  ) {
    return this.availabilityService.deleteException(
      getAuthUserId(request),
      exceptionId,
    );
  }

  // EXPLICIT TIME SLOTS FOR PROVIDER/VET
  @Post('time-slots')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async createTimeSlot(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateTimeSlotDto,
  ) {
    return this.availabilityService.createTimeSlot(
      getAuthUserId(request),
      dto,
    );
  }

  @Get('my-time-slots')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async findMyTimeSlots(@Req() request: AuthenticatedRequest) {
    return this.availabilityService.findMyTimeSlots(getAuthUserId(request));
  }

  @Patch('time-slots/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async updateTimeSlot(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) slotId: number,
    @Body() dto: UpdateTimeSlotStatusDto,
  ) {
    return this.availabilityService.updateTimeSlotStatus(
      getAuthUserId(request),
      slotId,
      dto.status,
    );
  }

  @Delete('time-slots/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
  )
  async deleteTimeSlot(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) slotId: number,
  ) {
    await this.availabilityService.deleteTimeSlot(
      getAuthUserId(request),
      slotId,
    );
    return { message: 'Time slot deleted successfully' };
  }
}
