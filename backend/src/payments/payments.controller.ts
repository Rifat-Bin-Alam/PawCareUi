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

import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { SimulatePaymentDto } from './dto/simulate-payment.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('payments')
@UseGuards(AuthGuard, RolesGuard)
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
  ) {}

  private getUserId(request: AuthenticatedRequest): number {
    return getAuthUserId(request);
  }

  // Pet owner: initiate sandbox checkout payment for a booking
  @Post()
  @Roles(UserRole.PET_OWNER)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.create(this.getUserId(request), dto);
  }

  // Pet owner: process & verify sandbox payment gateway result
  @Patch(':id/simulate')
  @Roles(UserRole.PET_OWNER)
  simulatePayment(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: SimulatePaymentDto,
  ) {
    return this.paymentsService.processSandboxPayment(
      this.getUserId(request),
      id,
      dto,
    );
  }

  @Post(':id/verify')
  @Roles(UserRole.PET_OWNER)
  verifySandboxPayment(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: SimulatePaymentDto,
  ) {
    return this.paymentsService.processSandboxPayment(
      this.getUserId(request),
      id,
      dto,
    );
  }

  // Pet owner: view own payment history
  @Get('my')
  @Roles(UserRole.PET_OWNER)
  findMyPayments(@Req() request: AuthenticatedRequest) {
    return this.paymentsService.findAllByOwner(this.getUserId(request));
  }

  // Admin: view all payment transactions
  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  findAllForAdmin() {
    return this.paymentsService.findAllForAdmin();
  }

  // Owner or Admin: retrieve printable payment receipt
  @Get(':id/receipt')
  @Roles(UserRole.PET_OWNER, UserRole.ADMIN)
  getReceipt(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.paymentsService.getReceipt(
      id,
      this.getUserId(request),
      request.user?.role === UserRole.ADMIN,
    );
  }
}
