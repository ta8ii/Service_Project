// GUARD 2: "Is your role allowed here?"
// It must run AFTER JwtAuthGuard, because JwtAuthGuard is what fills request.user.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { RequestWithUser } from './jwt-auth.guard';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Read the roles that were written in @Roles(...) above the method
    const allowedRoles = this.reflector.get<string[]>(
      ROLES_KEY,
      context.getHandler(),
    );
    if (!allowedRoles) return true; // no @Roles(...) -> any logged-in user

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!allowedRoles.includes(request.user.role)) {
      throw new ForbiddenException(`Only ${allowedRoles.join(', ')} can do this`);
    }
    return true;
  }
}
