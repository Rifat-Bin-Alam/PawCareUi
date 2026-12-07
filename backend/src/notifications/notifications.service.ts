import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as nodemailer from 'nodemailer';

import {
  Notification,
  NotificationType,
} from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  private readonly transporter: nodemailer.Transporter | null;

  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
  ) {
    if (
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    ) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      this.transporter = null;
    }
  }

  /**
   * Sends an email notification if SMTP is configured; otherwise silently skips
   * so in-app notifications and booking transactions never fail.
   */
  async sendOptionalEmail(
    recipientEmail: string | undefined,
    subject: string,
    text: string,
  ): Promise<void> {
    if (!this.transporter || !recipientEmail) {
      return;
    }

    try {
      await this.transporter.sendMail({
        from:
          process.env.SMTP_FROM ||
          '"PawCare Hub" <noreply@pawcarehub.local>',
        to: recipientEmail,
        subject: `[PawCare Hub] ${subject}`,
        text,
      });
    } catch (error) {
      console.error('Optional SMTP email delivery failed:', error);
    }
  }

  async create(
    userId: number,
    title: string,
    message: string,
    type: NotificationType = NotificationType.GENERAL,
    bookingId?: number,
    recipientEmail?: string,
  ): Promise<Notification> {
    const notification = this.notificationsRepository.create({
      userId,
      title: title.trim(),
      message: message.trim(),
      type,
      bookingId: bookingId ?? null,
    });

    const saved = await this.notificationsRepository.save(notification);
    await this.sendOptionalEmail(recipientEmail, title, message);
    return saved;
  }

  async findAllByUser(userId: number): Promise<Notification[]> {
    return this.notificationsRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async getUnreadCount(userId: number): Promise<number> {
    return this.notificationsRepository.count({
      where: {
        userId,
        isRead: false,
      },
    });
  }

  async markAsRead(
    notificationId: number,
    userId: number,
  ): Promise<Notification> {
    const notification = await this.notificationsRepository.findOne({
      where: {
        id: notificationId,
        userId,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    notification.isRead = true;

    return this.notificationsRepository.save(notification);
  }

  async markAllAsRead(userId: number): Promise<{ affected: number }> {
    const result = await this.notificationsRepository.update(
      {
        userId,
        isRead: false,
      },
      {
        isRead: true,
      },
    );

    return {
      affected: result.affected ?? 0,
    };
  }

  async delete(
    notificationId: number,
    userId: number,
  ): Promise<{ message: string }> {
    const result = await this.notificationsRepository.delete({
      id: notificationId,
      userId,
    });

    if (!result.affected) {
      throw new NotFoundException('Notification not found');
    }

    return {
      message: 'Notification deleted successfully',
    };
  }
}
