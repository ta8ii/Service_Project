// DECORATOR: @Roles('admin') puts a label on a method.
// RolesGuard reads this label to know who is allowed.
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
