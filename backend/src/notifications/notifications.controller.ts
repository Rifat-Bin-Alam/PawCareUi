import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { NotificationsService } from './notifications.service';
import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  // Get all notifications for the logged-in user
  @Get()
  findMyNotifications(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.findAllByUser(
      getAuthUserId(request),
    );
  }

  // Get unread notification count
  @Get('unread-count')
  getUnreadCount(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.getUnreadCount(
      getAuthUserId(request),
    );
  }

  // Mark all notifications as read
  @Patch('read-all')
  markAllAsRead(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.markAllAsRead(
      getAuthUserId(request),
    );
  }

  // Mark one notification as read
  @Patch(':id/read')
  markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAsRead(
      id,
      getAuthUserId(request),
    );
  }

  // Delete one notification
  @Delete(':id')
  deleteNotification(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationsService.delete(
      id,
      getAuthUserId(request),
    );
  }
}
