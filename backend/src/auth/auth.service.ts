import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { User, UserRole } from '../users/entities/user.entity';
import { RegisterUserDto } from '../users/dto/register-user.dto';
import { LoginUserDto } from '../users/dto/login-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  sanitizeUser(user: User) {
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

  async issueToken(user: User): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  async register(dto: RegisterUserDto) {
    // Public registration always creates PET_OWNER (enforced in UsersService).
    const user = await this.usersService.register(dto);
    const accessToken = await this.issueToken(user);
    return {
      message: 'Registration successful',
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async login(dto: LoginUserDto) {
    const user = await this.usersService.validateLogin(dto);
    const accessToken = await this.issueToken(user);
    return {
      message: 'Login successful',
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async getMe(userId: number) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      return null;
    }
    return {
      user: this.sanitizeUser(user),
    };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const updated = await this.usersService.updateOwnProfile(userId, dto);
    return {
      message: 'Profile updated successfully',
      user: this.sanitizeUser(updated),
    };
  }

  isStaffRole(role: UserRole): boolean {
    return (
      role === UserRole.VETERINARIAN ||
      role === UserRole.SERVICE_STAFF ||
      role === UserRole.SERVICE_PROVIDER
    );
  }
}
