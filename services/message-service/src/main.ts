// main.ts is the starting point: it creates the app and starts listening.
// The same port serves the HTTP routes and the Socket.IO WebSocket (/chat-socket).

// This line reads the .env file. It must stay FIRST, because the files below use process.env.
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  // Stop early with a clear message if something is missing from .env
  for (const name of ['MONGODB_URI', 'JWT_SECRET', 'GROUP_SERVICE_URL']) {
    if (!process.env[name]) {
      throw new Error(`Missing environment variable: ${name}`);
    }
  }

  const app = await NestFactory.create(AppModule);

  // Allow the browser to call this service from another domain
  app.enableCors();

  // Check every request body against its DTO (remove unknown fields, build DTO objects)
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Print "METHOD URL - Xms" for the HTTP requests
  app.useGlobalInterceptors(new LoggingInterceptor());

  const port = process.env.PORT || 5010;
  await app.listen(port);
  console.log(`message-service is running on port ${port}`);
}

bootstrap();
