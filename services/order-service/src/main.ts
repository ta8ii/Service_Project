// main.ts is the starting point: it creates the app and starts listening.

// This line reads the .env file. It must stay FIRST, because the files below use process.env.
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  // Stop early with a clear message if something is missing from .env
  for (const name of [
    'MONGODB_URI',
    'JWT_SECRET',
    'MENU_SERVICE_URL',
    'EVENT_SERVICE_URL',
    'WEBHOOK_SECRET',
    'PUBLIC_URL',
  ]) {
    if (!process.env[name]) {
      throw new Error(`Missing environment variable: ${name}`);
    }
  }

  const app = await NestFactory.create(AppModule);

  // Allow the browser to call this service from another domain
  app.enableCors();

  // Check every request body against its DTO:
  //  - whitelist: remove fields that are not in the DTO
  //  - transform: turn the plain JSON into a DTO object
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Print "METHOD URL - Xms" for the requests
  app.useGlobalInterceptors(new LoggingInterceptor());

  const port = process.env.PORT || 5004;
  await app.listen(port);
  console.log(`order-service is running on port ${port}`);
}

bootstrap();
