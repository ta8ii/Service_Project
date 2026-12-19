// Builds one proxy for each line of the route table (http-proxy-middleware v3).
import { IncomingMessage, ServerResponse } from 'http';
import type { Socket } from 'net';
import { createProxyMiddleware, RequestHandler } from 'http-proxy-middleware';
import { matchesPrefix, Route, ROUTES, SOCKET_ROUTES } from './routes';

// The service is down or its URL is wrong -> 502 with a clear JSON message
function onError(error: Error, req: IncomingMessage, res: ServerResponse | Socket) {
  console.log(`Proxy error for ${req.url}: ${error.message}`);
  if (res instanceof ServerResponse && !res.headersSent) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ statusCode: 502, message: 'The service is not available right now' }));
  } else {
    res.end(); // a WebSocket or a stream that already started: just close it
  }
}

// SSE (text/event-stream) must reach the browser at once, piece by piece.
// The gateway has no compression, and these headers stop other proxies (Render, nginx) buffering.
function onProxyRes(proxyRes: IncomingMessage) {
  if (String(proxyRes.headers['content-type']).startsWith('text/event-stream')) {
    proxyRes.headers['cache-control'] = 'no-cache, no-transform';
    proxyRes.headers['x-accel-buffering'] = 'no';
  }
}

// Returns the URL from .env, or null with a warning (so one missing service
// does not stop the whole gateway while the team is still building)
function targetOf(route: Route): string | null {
  const target = process.env[route.envName];
  if (!target) {
    console.warn(`${route.envName} is missing: ${route.prefix} is disabled`);
    return null;
  }
  return target;
}

export function createHttpProxies(): RequestHandler[] {
  const proxies: RequestHandler[] = [];
  for (const route of ROUTES) {
    const target = targetOf(route);
    if (!target) continue;

    proxies.push(
      createProxyMiddleware({
        target,
        changeOrigin: true, // the Host header becomes the service's host (needed on Render)
        pathFilter: (path) => matchesPrefix(path, route.prefix),
        pathRewrite: (path) => path.replace(/^\/api/, ''), // strip the leading "/api"
        // The Authorization header is forwarded as it is: each service checks the JWT itself
        on: { error: onError, proxyRes: onProxyRes },
      }),
    );
  }
  return proxies;
}

export function createSocketProxies(): { prefix: string; proxy: RequestHandler }[] {
  const proxies: { prefix: string; proxy: RequestHandler }[] = [];
  for (const route of SOCKET_ROUTES) {
    const target = targetOf(route);
    if (!target) continue;

    proxies.push({
      prefix: route.prefix,
      proxy: createProxyMiddleware({
        target,
        changeOrigin: true,
        ws: true, // also proxy WebSockets, not only HTTP
        pathFilter: (path) => matchesPrefix(path, route.prefix),
        on: { error: onError },
      }),
    });
  }
  return proxies;
}
