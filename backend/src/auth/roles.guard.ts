import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import {
  UserRole,
  UserAccountStatus,
  ProviderApplicationStatus,
} from '../users/entities/user.entity';
import { ROLES_KEY } from './roles.decorator';
import { UsersService } from '../users/users.service';
import type { AuthenticatedRequest } from './auth.guard';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles are specified, allow access after authentication.
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.authUserId ?? request.user?.id ?? request.session?.userId;

    if (!userId) {
      throw new ForbiddenException('User session not found');
    }

    const user = await this.usersService.findById(userId);

    if (
      !user ||
      !user.isActive ||
      user.accountStatus !== UserAccountStatus.ACTIVE
    ) {
      throw new ForbiddenException('User account is unavailable');
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        'You do not have permission to access this resource',
      );
    }

    // Service providers approved via public application must hold APPROVED status.
    if (
      (user.role === UserRole.SERVICE_PROVIDER ||
        user.role === UserRole.SERVICE_STAFF) &&
      user.providerApplicationStatus !== ProviderApplicationStatus.APPROVED &&
      user.providerApplicationStatus !== ProviderApplicationStatus.NOT_APPLIED
    ) {
      throw new ForbiddenException(
        'Your provider application must be approved before accessing this resource',
      );
    }

    return true;
  }
}
