// INTERCEPTOR: runs around the controller method (before AND after it).
// It measures the time and prints: GET /borrowings/me - 12ms
// It does not change the response.
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, finalize } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const start = Date.now(); // before the controller

    return next.handle().pipe(
      // finalize runs at the end, whether the request succeeded or failed
      finalize(() => {
        const ms = Date.now() - start;
        console.log(`${request.method} ${request.url} - ${ms}ms`);
      }),
    );
  }
}
