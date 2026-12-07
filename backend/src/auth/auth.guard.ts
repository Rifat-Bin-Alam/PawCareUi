import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsersService } from '../users/users.service';
import { UserAccountStatus } from '../users/entities/user.entity';

export interface AuthenticatedRequest extends Request {
  authUserId?: number;
  user?: {
    id: number;
    email: string;
    role: string;
    fullName: string;
    accountStatus: string;
    providerApplicationStatus: string;
  };
}

/**
 * Extracts and verifies the authenticated user from a Bearer JWT token
 * (or fallback session cookie for backwards compatibility).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookieToken = (
      request as Request & { cookies?: Record<string, string> }
    ).cookies?.pawcare_token;
    if (cookieToken) {
      return cookieToken;
    }
    return null;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);
    let userId: number | undefined;

    if (token) {
      try {
        const payload = await this.jwtService.verifyAsync<{ sub: number }>(
          token,
          {
            secret:
              process.env.JWT_SECRET ||
              'pawcarehub-dev-jwt-secret-change-in-production',
          },
        );
        userId = Number(payload.sub);
      } catch (err) {
        if (err instanceof Error && err.name === 'TokenExpiredError') {
          throw new UnauthorizedException(
            'Your authentication token has expired. Please log in again.',
          );
        }
        throw new UnauthorizedException('Invalid authentication token');
      }
    } else if (request.session?.userId) {
      userId = request.session.userId;
    }

    if (!userId || !Number.isInteger(userId)) {
      throw new UnauthorizedException('Please log in first');
    }

    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Your session is invalid');
    }

    if (
      !user.isActive ||
      user.accountStatus !== UserAccountStatus.ACTIVE
    ) {
      throw new ForbiddenException(
        'Your account is currently suspended or deactivated',
      );
    }

    request.authUserId = user.id;
    request.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      accountStatus: user.accountStatus,
      providerApplicationStatus: user.providerApplicationStatus,
    };

    return true;
  }
}

/**
 * Helper used by controllers to retrieve the authenticated user ID
 * regardless of whether JWT or session auth populated it.
 */
export function getAuthUserId(request: AuthenticatedRequest): number {
  const userId = request.authUserId ?? request.user?.id ?? request.session?.userId;
  if (!userId) {
    throw new UnauthorizedException('Please log in first');
  }
  return userId;
}
