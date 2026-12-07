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

import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  private getProviderId(request: AuthenticatedRequest): number {
    return getAuthUserId(request);
  }

  // Public: list active services (supports optional category/departmentId catalog filtering)
  @Get()
  findAll(
    @Query('category') category?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    if (category || departmentId) {
      return this.servicesService.findCatalog(
        category,
        departmentId ? Number(departmentId) : undefined,
      );
    }
    return this.servicesService.findAll();
  }

  // Public: enriched service catalog with provider and department details
  @Get('catalog')
  findCatalog(
    @Query('category') category?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.servicesService.findCatalog(
      category,
      departmentId ? Number(departmentId) : undefined,
    );
  }

  // Admin: list all services (active + inactive)
  @Get('admin/all')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  findAllForAdmin() {
    return this.servicesService.findAllForAdmin();
  }

  // Provider/Staff/Vet: list services owned by the logged-in provider
  // Keep this route above @Get(':id')
  @Get('provider/mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
  )
  findMine(@Req() request: AuthenticatedRequest) {
    return this.servicesService.findAllByProvider(
      this.getProviderId(request),
    );
  }

  // Public: view one active service
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.servicesService.findOne(id);
  }

  // Provider/Staff/Vet/Admin: create a service
  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
    UserRole.ADMIN,
  )
  create(
    @Body() dto: CreateServiceDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const role = request.user?.role as UserRole | undefined;
    return role
      ? this.servicesService.create(this.getProviderId(request), dto, role)
      : this.servicesService.create(this.getProviderId(request), dto);
  }

  // Provider/Staff/Vet/Admin: update a service
  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
    UserRole.ADMIN,
  )
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServiceDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const isAdmin = request.user?.role === UserRole.ADMIN;
    return isAdmin
      ? this.servicesService.update(id, this.getProviderId(request), dto, true)
      : this.servicesService.update(id, this.getProviderId(request), dto);
  }

  // Provider/Staff/Vet/Admin: deactivate a service
  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(
    UserRole.SERVICE_STAFF,
    UserRole.SERVICE_PROVIDER,
    UserRole.VETERINARIAN,
    UserRole.ADMIN,
  )
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const isAdmin = request.user?.role === UserRole.ADMIN;
    if (isAdmin) {
      await this.servicesService.remove(id, this.getProviderId(request), true);
    } else {
      await this.servicesService.remove(id, this.getProviderId(request));
    }

    return { message: 'Service deactivated successfully' };
  }
}
