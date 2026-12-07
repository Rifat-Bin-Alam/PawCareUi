import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import type { Response } from 'express';
import { JwtService } from '@nestjs/jwt';

import { UsersService } from './users.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { CreateProviderApplicationDto } from './dto/create-provider-application.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { User, UserAccountStatus, UserRole } from './entities/user.entity';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      accountStatus: user.accountStatus,
      isActive: user.isActive,
      address: user.address,
      bio: user.bio,
      specialty: user.specialty,
      providerApplicationStatus: user.providerApplicationStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  @Post('register')
  async register(@Body() dto: RegisterUserDto) {
    const user = await this.usersService.register(dto);
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    return {
      message: 'Registration successful',
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  @Post('login')
  async login(
    @Body() dto: LoginUserDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.usersService.validateLogin(dto);
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    const result = {
      message: 'Login successful',
      accessToken,
      user: this.sanitizeUser(user),
    };

    // Keep optional express-session populated if session middleware is active.
    if (request.session) {
      await new Promise<void>((resolve) => {
        request.session.regenerate(() => {
          request.session.userId = result.user.id;
          request.session.save(() => resolve());
        });
      });
    }

    response.cookie('pawcare_token', result.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
    });

    return result;
  }

  @Get('staff')
  async getPublicStaffDirectory() {
    return this.usersService.findPublicStaffDirectory();
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.PET_OWNER)
  @Post('provider-application')
  async submitProviderApplication(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateProviderApplicationDto,
  ) {
    const userId = getAuthUserId(request);
    const application =
      await this.usersService.submitProviderApplication(userId, dto);

    return {
      message: 'Provider application submitted successfully',
      application: {
        id: application.id,
        businessName: application.businessName,
        serviceCategory: application.serviceCategory,
        businessAddress: application.businessAddress,
        businessDescription: application.businessDescription,
        status: application.status,
        createdAt: application.createdAt,
      },
    };
  }

  // Admin: list all users
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  async getAllUsersForAdmin() {
    return this.usersService.findAllForAdmin();
  }

  // Admin: update user account status (activate, suspend, deactivate)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/status')
  async updateUserStatus(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateAccountStatus(
      id,
      getAuthUserId(request),
      dto.accountStatus,
    );
  }

  // Admin: onboard a new Veterinarian or Service Staff member
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('admin/staff')
  async createStaff(@Body() dto: CreateStaffDto) {
    return this.usersService.createStaffAccount(dto);
  }

  // Admin: list pending provider applications
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/provider-applications')
  async getPendingProviderApplications() {
    const applications =
      await this.usersService.findPendingProviderApplications();

    return {
      applications: applications.map((application) => ({
        id: application.id,
        businessName: application.businessName,
        serviceCategory: application.serviceCategory,
        businessAddress: application.businessAddress,
        businessDescription: application.businessDescription,
        status: application.status,
        createdAt: application.createdAt,
        applicant: application.user
          ? {
              id: application.user.id,
              fullName: application.user.fullName,
              email: application.user.email,
              phone: application.user.phone,
            }
          : null,
      })),
    };
  }

  // Admin: approve a provider application
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/provider-applications/:id/approve')
  async approveProviderApplication(
    @Param('id', ParseIntPipe) applicationId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const adminId = getAuthUserId(request);
    const user = await this.usersService.approveProviderApplication(
      applicationId,
      adminId,
    );

    return {
      message: 'Provider application approved successfully',
      user: this.sanitizeUser(user),
    };
  }

  // Admin: reject a provider application
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/provider-applications/:id/reject')
  async rejectProviderApplication(
    @Param('id', ParseIntPipe) applicationId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const adminId = getAuthUserId(request);
    const user = await this.usersService.rejectProviderApplication(
      applicationId,
      adminId,
    );

    return {
      message: 'Provider application rejected successfully',
      user: this.sanitizeUser(user),
    };
  }

  @UseGuards(AuthGuard)
  @Get('me')
  async getCurrentUser(@Req() request: AuthenticatedRequest) {
    const userId = getAuthUserId(request);
    const user = await this.usersService.findById(userId);

    if (
      !user ||
      !user.isActive ||
      user.accountStatus !== UserAccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Session is no longer valid');
    }

    return {
      user: this.sanitizeUser(user),
    };
  }

  @UseGuards(AuthGuard)
  @Patch('me')
  async updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateOwnProfile(
      getAuthUserId(request),
      dto,
    );
    return {
      message: 'Profile updated successfully',
      user: this.sanitizeUser(updated),
    };
  }

  @Post('logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (request.session?.userId) {
      await new Promise<void>((resolve) => {
        request.session.destroy(() => resolve());
      });
    }

    response.clearCookie('pawcare_token');
    response.clearCookie('pawcarehub.sid', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
    });

    return {
      message: 'Logout successful',
    };
  }
}
