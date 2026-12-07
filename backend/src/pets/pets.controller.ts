import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import * as path from 'path';

import { PetsService } from './pets.service';
import { CreatePetDto } from './dto/create-pet.dto';
import { UpdatePetDto } from './dto/update-pet.dto';

import { AuthGuard, getAuthUserId } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

const PET_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'pets');

@Controller('pets')
@UseGuards(AuthGuard, RolesGuard)
export class PetsController {
  constructor(private readonly petsService: PetsService) {}

  private getOwnerId(request: AuthenticatedRequest): number {
    return getAuthUserId(request);
  }

  // Create a new pet
  @Post()
  @Roles(UserRole.PET_OWNER)
  async create(
    @Body() dto: CreatePetDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const ownerId = this.getOwnerId(request);
    return this.petsService.create(ownerId, dto);
  }

  // Get all pets belonging to the authenticated owner
  @Get()
  @Roles(UserRole.PET_OWNER)
  async findAll(@Req() request: AuthenticatedRequest) {
    const ownerId = this.getOwnerId(request);
    return this.petsService.findAllByOwner(ownerId);
  }

  // Get unified pet details (profile + booking history + medical records)
  @Get(':id/details')
  @Roles(UserRole.PET_OWNER, UserRole.VETERINARIAN, UserRole.ADMIN)
  async getDetails(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = this.getOwnerId(request);
    const role = (request.user?.role ?? UserRole.PET_OWNER) as UserRole;
    return this.petsService.getPetDetails(id, userId, role);
  }

  // Upload pet photo with strict MIME type and size validation
  @Post(':id/photo')
  @Roles(UserRole.PET_OWNER)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          fs.mkdirSync(PET_UPLOAD_DIR, { recursive: true });
          cb(null, PET_UPLOAD_DIR);
        },
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
          const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)
            ? ext
            : '.jpg';
          cb(null, `pet-${req.params.id}-${Date.now()}${safeExt}`);
        },
      }),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max
      },
      fileFilter: (_req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowed.includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Only JPEG, PNG, and WEBP image files are allowed',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadPhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('Please select a valid image file to upload');
    }
    const ownerId = this.getOwnerId(request);
    const photoUrl = `/uploads/pets/${file.filename}`;
    return this.petsService.updatePhoto(id, ownerId, photoUrl);
  }

  // Get one pet belonging to the authenticated owner
  @Get(':id')
  @Roles(UserRole.PET_OWNER)
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const ownerId = this.getOwnerId(request);
    return this.petsService.findOne(id, ownerId);
  }

  // Update a pet belonging to the authenticated owner
  @Patch(':id')
  @Roles(UserRole.PET_OWNER)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePetDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const ownerId = this.getOwnerId(request);
    return this.petsService.update(id, ownerId, dto);
  }

  // Delete a pet belonging to the authenticated owner
  @Delete(':id')
  @Roles(UserRole.PET_OWNER)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    const ownerId = this.getOwnerId(request);
    await this.petsService.remove(id, ownerId);

    return {
      message: 'Pet deleted successfully',
    };
  }
}
