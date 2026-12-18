// GUARD 1: "Are you logged in?"
// It reads the header "Authorization: Bearer <token>" and verifies the token.
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

// What is inside the token (decided in the team contract)
export interface JwtPayload {
  sub: string; // the user's id
  name: string;
  email: string;
  role: 'student' | 'admin';
}

// A normal request, plus the logged-in user
export interface RequestWithUser extends Request {
  user: JwtPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    // "Bearer abc.def.ghi" -> type = "Bearer", token = "abc.def.ghi"
    const [type, token] = (request.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Please log in first');
    }

    try {
      // verifyAsync fails if the token was changed, has expired, or used another secret
      request.user = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: ['HS256'],
      });
      return true; // allowed
    } catch {
      throw new UnauthorizedException('Your login is invalid or has expired');
    }
  }
}
