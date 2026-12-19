// main.ts is the starting point: it creates the app, adds the proxies and starts listening.

// This line reads the .env file. It must stay FIRST, because the files below use process.env.
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { AppModule } from './app.module';
import { loggingMiddleware } from './common/logging.middleware';
import { createHttpProxies, createSocketProxies } from './proxies';
import { matchesPrefix } from './routes';

async function bootstrap() {
  // bodyParser: false -> the gateway must NOT read the body, it passes it on untouched
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // Allow the browser (the Vercel frontend) to call the gateway
  app.enableCors();

  // Print every request, proxied or not
  app.use(loggingMiddleware);

  // The proxies run BEFORE the Nest routes. A request that matches no prefix
  // goes on to Nest (GET /health, or 404).
  for (const proxy of createHttpProxies()) app.use(proxy);

  const socketProxies = createSocketProxies();
  for (const { proxy } of socketProxies) app.use(proxy); // the first HTTP part (Socket.IO polling)

  const port = process.env.PORT || 4000;
  await app.listen(port);

  // WEBSOCKETS: an "upgrade" request turns HTTP into a WebSocket.
  // It never goes through Express, so we pass it to the right proxy ourselves.
  const server = app.getHttpServer();
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const match = socketProxies.find(({ prefix }) => matchesPrefix(req.url ?? '', prefix));
    if (match) {
      match.proxy.upgrade(req, socket as any, head);
    } else {
      socket.destroy(); // not a WebSocket route we know
    }
  });

  console.log(`gateway is running on port ${port}`);
}

bootstrap();
