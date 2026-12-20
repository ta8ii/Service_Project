import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, finalize } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const { method, url } = context.switchToHttp().getRequest();
    const start = Date.now();
    // finalize runs once when the request ends (success, error or closed stream)
    return next.handle().pipe(
      finalize(() => this.logger.log(`${method} ${url} - ${Date.now() - start}ms`)),
    );
  }
}
