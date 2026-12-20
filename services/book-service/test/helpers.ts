/* eslint-disable @typescript-eslint/no-explicit-any */
// Helpers shared by the tests.
//
//  - FakeBookModel : a tiny in-memory stand-in for the Mongoose model.   (MOCK)
//  - startCourseMock: a real HTTP server that acts like course-service.  (MOCK)
//  - makeToken     : signs real JWTs, so the real guards are exercised.
import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo } from 'net';
import { JwtService } from '@nestjs/jwt';

export const TEST_SECRET = 'test-only-secret-not-the-team-secret';

// ---------- tokens ----------
export type Role = 'student' | 'admin';
const jwt = new JwtService({ secret: TEST_SECRET });

export function makeToken(role: Role = 'student', extra: Record<string, unknown> = {}) {
  return jwt.sign(
    { sub: 'a'.repeat(24), name: 'Test User', email: 'test@campus.test', role, ...extra },
    { algorithm: 'HS256', expiresIn: '7d' },
  );
}
// Signed with the right secret, but it expired a minute ago (no expiresIn: the payload has its own exp)
export const expiredToken = () =>
  jwt.sign(
    { sub: 'a'.repeat(24), name: 'Test User', email: 'test@campus.test', role: 'admin', exp: Math.floor(Date.now() / 1000) - 60 },
    { algorithm: 'HS256' },
  );
export const wrongSecretToken = () =>
  new JwtService({ secret: 'another-secret' }).sign(
    { sub: 'a'.repeat(24), name: 'X', email: 'x@x.test', role: 'admin' },
    { algorithm: 'HS256' },
  );
// Right secret but a different algorithm: must be refused (only HS256 is allowed)
export const hs512Token = () =>
  jwt.sign(
    { sub: 'a'.repeat(24), name: 'X', email: 'x@x.test', role: 'admin' },
    { algorithm: 'HS512' },
  );

// ---------- in-memory model (MOCK) ----------
export class FakeBookModel {
  docs: any[] = [];
  updateCalls: { filter: any; update: any }[] = [];
  private seq = 0;

  private nextId() {
    return (++this.seq).toString(16).padStart(24, '0');
  }

  private matches(doc: any, filter: any): boolean {
    return Object.entries(filter ?? {}).every(([key, cond]: [string, any]) => {
      if (key === '$expr') {
        const [a, b] = cond.$lt.map((p: string) => doc[p.slice(1)]);
        return a < b;
      }
      if (cond && typeof cond === 'object' && '$gt' in cond) return doc[key] > cond.$gt;
      return String(doc[key]) === String(cond);
    });
  }

  countDocuments = async () => this.docs.length;

  create = async (data: any) => {
    const list = Array.isArray(data) ? data : [data];
    const created = list.map((d) => ({
      ...d,
      _id: this.nextId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    this.docs.push(...created);
    return Array.isArray(data) ? created : created[0];
  };

  find = (filter: any = {}) => {
    let list = this.docs.filter((d) => this.matches(d, filter)).map((d) => ({ ...d }));
    const chain: any = {
      sort: (s: Record<string, 1 | -1>) => {
        const [[field, dir]] = Object.entries(s);
        list = [...list].sort((a, b) => (a[field] > b[field] ? dir : -dir));
        return chain;
      },
      lean: async () => list,
    };
    return chain;
  };

  findById = (id: string) => ({
    lean: async () => {
      const found = this.docs.find((d) => d._id === id);
      return found ? { ...found } : null;
    },
  });

  findOneAndUpdate = (filter: any, update: any) => {
    this.updateCalls.push({ filter, update });
    return {
      lean: async () => {
        const doc = this.docs.find((d) => this.matches(d, filter));
        if (!doc) return null;
        for (const [k, v] of Object.entries(update.$inc)) doc[k] += v as number;
        doc.updatedAt = new Date();
        return { ...doc };
      },
    };
  };

  exists = async (filter: any) => {
    const doc = this.docs.find((d) => this.matches(d, filter));
    return doc ? { _id: doc._id } : null;
  };
}

// ---------- course-service stand-in (MOCK, but a real HTTP server) ----------
export type CourseMock = {
  url: string;
  requests: { url: string; authorization?: string }[];
  // what to answer: a course, 404, or a 500 error
  mode: 'ok' | 'notfound' | 'error';
  course: Record<string, unknown>;
  close: () => Promise<void>;
};

export async function startCourseMock(): Promise<CourseMock> {
  const state: CourseMock = {
    url: '',
    requests: [],
    mode: 'ok',
    course: { _id: 'c'.repeat(24), title: 'Software Engineering', code: 'CS301' },
    close: async () => undefined,
  };
  const server: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    state.requests.push({ url: req.url ?? '', authorization: req.headers.authorization });
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (state.mode === 'notfound') return send(404, { message: 'Course not found' });
    if (state.mode === 'error') return send(500, { message: 'boom' });
    send(200, state.course);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  state.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  state.close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return state;
}
