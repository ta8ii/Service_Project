// REQUEST LOG, like the LoggingInterceptor in the services.
// It is a middleware and not an interceptor, because the proxied requests never reach
// a Nest controller, so an interceptor would only see GET /health.
// It prints: GET /api/menu - 35ms
import type { NextFunction, Request, Response } from 'express';

export function loggingMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  // "close" runs at the end, whether the request succeeded, failed or was aborted
  res.on('close', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} - ${ms}ms`);
  });

  next();
}
