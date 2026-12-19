// GUARD: "Is this webhook really from our payment company?"
// The webhook URL is public, so anyone could call it and mark an order as paid.
// The payment company sends a secret in the "x-webhook-secret" header. Only it knows it.
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class WebhookSecretGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const secret = request.headers['x-webhook-secret'];

    if (!process.env.WEBHOOK_SECRET || secret !== process.env.WEBHOOK_SECRET) {
      throw new UnauthorizedException('Wrong or missing webhook secret');
    }
    return true;
  }
}
