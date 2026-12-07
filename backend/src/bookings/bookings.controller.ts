import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { RequestCancellationDto } from './dto/request-cancellation.dto';
import { ReviewCancellationDto } from './dto/review-cancellation.dto';
import { RequestRefundDto } from './dto/request-refund.dto';
import { ReviewRefundDto } from './dto/review-refund.dto';
import {
  CreateRescheduleRequestDto,
  OwnerCancelBookingDto,
  ReviewRescheduleRequestDto,
} from './dto/reschedule.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('bookings')
@UseGuards(AuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  private getUserId(request: AuthenticatedRequest): number {
    return getAuthUserId(request);
  }

  // Pet owner: create a booking
  @Post()
  @Roles(UserRole.PET_OWNER)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(this.getUserId(request), dto);
  }

  // Pet owner: view own bookings
  @Get('my')
  @Roles(UserRole.PET_OWNER)
  findMyBookings(@Req() request: AuthenticatedRequest) {
    return this.bookingsService.findAllByOwner(this.getUserId(request));
  }

  // Provider / Vet / Service Staff: view assigned bookings
  @Get('provider')
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
  )
  findProviderBookings(@Req() request: AuthenticatedRequest) {
    return this.bookingsService.findAllByProvider(
      this.getUserId(request),
      request.user?.role as UserRole | undefined,
    );
  }

  // Admin: list bookings and their cancellation/refund requests
  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  findAllForAdmin() {
    return this.bookingsService.findAllForAdmin();
  }

  // Reschedule requests for owner, vet/staff, or admin
  @Get('reschedule-requests')
  @Roles(
    UserRole.PET_OWNER,
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.ADMIN,
  )
  findRescheduleRequests(@Req() request: AuthenticatedRequest) {
    return this.bookingsService.findRescheduleRequestsForUser(
      this.getUserId(request),
      (request.user?.role ?? UserRole.PET_OWNER) as UserRole,
    );
  }

  // Vet/Staff/Admin: approve or decline a reschedule request
  @Patch('reschedule-requests/:reqId/review')
  @Roles(
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.ADMIN,
  )
  reviewReschedule(
    @Param('reqId', ParseIntPipe) reqId: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewRescheduleRequestDto,
  ) {
    return this.bookingsService.reviewRescheduleRequest(
      reqId,
      this.getUserId(request),
      (request.user?.role ?? UserRole.ADMIN) as UserRole,
      dto.decision,
      dto.note,
    );
  }

  // View single booking details
  @Get(':id')
  @Roles(
    UserRole.PET_OWNER,
    UserRole.VETERINARIAN,
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.ADMIN,
  )
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.bookingsService.findOneForUser(
      id,
      this.getUserId(request),
      (request.user?.role ?? UserRole.PET_OWNER) as UserRole,
    );
  }

  // Pet owner: cancel eligible pending or confirmed booking and release slot
  @Patch(':id/cancel')
  @Roles(UserRole.PET_OWNER)
  cancelByOwner(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: OwnerCancelBookingDto,
  ) {
    return this.bookingsService.cancelByOwner(
      id,
      this.getUserId(request),
      dto.reason,
    );
  }

  // Pet owner: request schedule change for upcoming booking
  @Post(':id/reschedule-request')
  @Roles(UserRole.PET_OWNER)
  requestReschedule(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateRescheduleRequestDto,
  ) {
    return this.bookingsService.createRescheduleRequest(
      id,
      this.getUserId(request),
      dto,
    );
  }

  // Provider / Vet / Service Staff: confirm, reject, cancel or complete a booking
  @Patch(':id/status')
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
  )
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.updateStatus(
      id,
      this.getUserId(request),
      dto.status,
    );
  }

  // Provider: request cancellation (does not cancel immediately)
  @Post(':id/cancellation-request')
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
  )
  requestCancellation(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RequestCancellationDto,
  ) {
    return this.bookingsService.requestCancellation(
      id,
      this.getUserId(request),
      dto.reason,
    );
  }

  // Admin: approve or reject provider cancellation request
  @Patch(':id/cancellation-review')
  @Roles(UserRole.ADMIN)
  reviewCancellation(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewCancellationDto,
  ) {
    return this.bookingsService.reviewCancellation(
      id,
      this.getUserId(request),
      dto.decision,
      dto.note,
    );
  }

  // Pet owner: request refund for approved cancellation
  @Post(':id/refund-request')
  @Roles(UserRole.PET_OWNER)
  requestRefund(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RequestRefundDto,
  ) {
    return this.bookingsService.requestRefund(
      id,
      this.getUserId(request),
      dto.reason,
    );
  }

  // Admin: approve or reject a refund request
  @Patch(':id/refund-review')
  @Roles(UserRole.ADMIN)
  reviewRefund(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewRefundDto,
  ) {
    return this.bookingsService.reviewRefund(
      id,
      this.getUserId(request),
      dto.decision,
      dto.note,
    );
  }

  // Admin: record a refund after the actual payment provider confirms it
  @Patch(':id/refund-process')
  @Roles(UserRole.ADMIN)
  processRefund(
    @Param('id', ParseIntPipe) id: number,
    @Body('transactionReference') transactionReference: string,
  ) {
    return this.bookingsService.processRefund(id, transactionReference);
  }
}
