/* eslint-disable @typescript-eslint/no-explicit-any */
// MOCKED tests: the REAL controller, guards, pipes, DTOs, interceptor and service run,
// but the database is an in-memory fake (FakeBookModel) and course-service is a local
// HTTP stand-in. These tests do NOT prove anything about MongoDB itself:
// see books.real-db.spec.ts for the tests that need MongoDB Atlas.
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BooksController } from '../src/books/books.controller';
import { BooksService } from '../src/books/books.service';
import { Book } from '../src/books/schemas/books.schema';
import { LoggingInterceptor } from '../src/common/interceptors/logging.interceptor';
import {
  CourseMock,
  expiredToken,
  FakeBookModel,
  hs512Token,
  makeToken,
  startCourseMock,
  TEST_SECRET,
  wrongSecretToken,
} from './helpers';

const COURSE_ID = 'c'.repeat(24);
const MISSING_ID = 'f'.repeat(24);

describe('book-service (MOCKED database and course-service)', () => {
  let app: INestApplication;
  let model: FakeBookModel;
  let service: BooksService;
  let course: CourseMock;
  let http: () => ReturnType<typeof request>;
  const admin = () => `Bearer ${makeToken('admin')}`;
  const student = () => `Bearer ${makeToken('student')}`;

  beforeAll(async () => {
    course = await startCourseMock();
    process.env.COURSE_SERVICE_URL = course.url;
  });
  afterAll(async () => {
    await course.close();
  });

  beforeEach(async () => {
    model = new FakeBookModel();
    course.mode = 'ok';
    course.requests.length = 0;
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ global: true, secret: TEST_SECRET })],
      controllers: [BooksController],
      providers: [BooksService, { provide: getModelToken(Book.name), useValue: model }],
    }).compile();
    app = moduleRef.createNestApplication();
    // The same global setup as main.ts
    app.enableCors();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new LoggingInterceptor());
    await app.init(); // runs onModuleInit -> the seed
    service = moduleRef.get(BooksService);
    http = () => request(app.getHttpServer());
  });
  afterEach(async () => {
    await app.close();
  });

  const firstBook = (title: string) => model.docs.find((d) => d.title === title);

  // ---------------------------------------------------------------- seed
  describe('seed data', () => {
    it('adds exactly 3 books when the collection is empty', () => {
      expect(model.docs).toHaveLength(3);
    });
    it('has a book with exactly one copy, and no fake courseId', () => {
      expect(model.docs.some((d) => d.totalCopies === 1 && d.availableCopies === 1)).toBe(true);
      expect(model.docs.every((d) => d.courseId === undefined)).toBe(true);
    });
    it('does not add duplicates when the service starts again', async () => {
      await service.onModuleInit();
      await service.onModuleInit();
      expect(model.docs).toHaveLength(3);
    });
  });

  // ---------------------------------------------------------------- reading
  describe('GET /books and GET /books/:id (public)', () => {
    it('returns all books as plain JSON (no wrapper)', async () => {
      const res = await http().get('/books').expect(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(3);
      expect(Object.keys(res.body[0]).sort()).toEqual(
        ['_id', 'author', 'availableCopies', 'createdAt', 'title', 'totalCopies', 'updatedAt'].sort(),
      );
    });
    it('returns one book', async () => {
      const id = firstBook('Clean Code')._id;
      const res = await http().get(`/books/${id}`).expect(200);
      expect(res.body.title).toBe('Clean Code');
    });
    it('answers 400 for an invalid ObjectId', async () => {
      const res = await http().get('/books/not-an-id').expect(400);
      expect(res.body.message).toMatch(/not a valid id/);
    });
    it('answers 404 for a book that does not exist', async () => {
      await http().get(`/books/${MISSING_ID}`).expect(404);
    });
    it('has no /api prefix (the gateway removes it)', async () => {
      await http().get('/api/books').expect(404);
    });
  });

  // ---------------------------------------------------------------- auth
  describe('authentication and authorization (POST /books)', () => {
    const body = { title: 'New Book', author: 'New Author', totalCopies: 2 };

    it('admin can create a book; availableCopies starts equal to totalCopies', async () => {
      const res = await http().post('/books').set('Authorization', admin()).send(body).expect(201);
      expect(res.body).toMatchObject({ title: 'New Book', totalCopies: 2, availableCopies: 2 });
      expect(model.docs).toHaveLength(4);
    });
    it('student gets 403', async () => {
      const res = await http().post('/books').set('Authorization', student()).send(body).expect(403);
      expect(res.body.message).toMatch(/admin/);
      expect(model.docs).toHaveLength(3);
    });
    it('missing token gets 401', async () => {
      await http().post('/books').send(body).expect(401);
    });
    it('malformed Authorization header gets 401', async () => {
      await http().post('/books').set('Authorization', 'Token abc').send(body).expect(401);
      await http().post('/books').set('Authorization', 'Bearer').send(body).expect(401);
    });
    it('garbage token gets 401', async () => {
      await http().post('/books').set('Authorization', 'Bearer not.a.jwt').send(body).expect(401);
    });
    it('token signed with another secret gets 401', async () => {
      await http().post('/books').set('Authorization', `Bearer ${wrongSecretToken()}`).send(body).expect(401);
    });
    it('token with another algorithm (HS512) gets 401', async () => {
      await http().post('/books').set('Authorization', `Bearer ${hs512Token()}`).send(body).expect(401);
    });
    it('expired token gets 401', async () => {
      const res = await http().post('/books').set('Authorization', `Bearer ${expiredToken()}`).send(body).expect(401);
      expect(res.body.message).toMatch(/invalid or has expired/);
    });
    it('PATCH /books/:id/copies needs a token (401) but not the admin role', async () => {
      const id = firstBook('Clean Code')._id;
      await http().patch(`/books/${id}/copies`).send({ change: -1 }).expect(401);
      await http().patch(`/books/${id}/copies`).set('Authorization', student()).send({ change: -1 }).expect(200);
    });
    it('GET endpoints stay public', async () => {
      await http().get('/books').expect(200);
      course.mode = 'ok';
      await http().get(`/books/course/${COURSE_ID}`).expect(200);
    });
  });

  // ---------------------------------------------------------------- DTO validation
  describe('DTO validation (POST /books)', () => {
    const ok = { title: 'T', author: 'A', totalCopies: 1 };
    const post = (b: unknown) => http().post('/books').set('Authorization', admin()).send(b as any);

    it.each([
      ['missing title', { author: 'A', totalCopies: 1 }],
      ['empty title', { ...ok, title: '' }],
      ['whitespace-only title', { ...ok, title: '   ' }],
      ['non-string title', { ...ok, title: 5 }],
      ['missing author', { title: 'T', totalCopies: 1 }],
      ['empty author', { ...ok, author: '' }],
      ['missing totalCopies', { title: 'T', author: 'A' }],
      ['totalCopies 0', { ...ok, totalCopies: 0 }],
      ['negative totalCopies', { ...ok, totalCopies: -3 }],
      ['decimal totalCopies', { ...ok, totalCopies: 1.5 }],
      ['string totalCopies', { ...ok, totalCopies: '3' }],
      ['courseId not an ObjectId', { ...ok, courseId: 'abc' }],
    ])('rejects %s with 400', async (_name, b) => {
      await post(b).expect(400);
      expect(model.docs).toHaveLength(3);
    });

    it('ignores unknown fields (whitelist): a client cannot set availableCopies', async () => {
      const res = await post({ ...ok, totalCopies: 4, availableCopies: 99, isbn: 'x' }).expect(201);
      expect(res.body.availableCopies).toBe(4);
      expect(res.body.isbn).toBeUndefined();
    });
    it('trims spaces around title and author', async () => {
      const res = await post({ title: '  Spaced  ', author: ' Me ', totalCopies: 1 }).expect(201);
      expect(res.body).toMatchObject({ title: 'Spaced', author: 'Me' });
    });
  });

  // ---------------------------------------------------------------- course integration
  describe('course-service integration (MOCKED course-service)', () => {
    const withCourse = { title: 'Course Book', author: 'A', totalCopies: 1, courseId: COURSE_ID };
    const post = (b: unknown) => http().post('/books').set('Authorization', admin()).send(b as any);

    it('does not call course-service when there is no courseId', async () => {
      await post({ title: 'T', author: 'A', totalCopies: 1 }).expect(201);
      expect(course.requests).toHaveLength(0);
    });
    it('validates courseId with GET /courses/:id and forwards the Authorization header', async () => {
      const token = admin();
      const res = await http().post('/books').set('Authorization', token).send(withCourse).expect(201);
      expect(res.body.courseId).toBe(COURSE_ID);
      expect(course.requests).toEqual([{ url: `/courses/${COURSE_ID}`, authorization: token }]);
    });
    it('returns 400 "Course not found" when the course does not exist', async () => {
      course.mode = 'notfound';
      const res = await post(withCourse).expect(400);
      expect(res.body.message).toBe('Course not found');
      expect(model.docs).toHaveLength(3);
    });
    it('returns 502, NOT success, when course-service answers 500', async () => {
      course.mode = 'error';
      await post(withCourse).expect(502);
      expect(model.docs).toHaveLength(3);
    });
    it('returns 502, NOT success, when course-service cannot be reached', async () => {
      const keep = process.env.COURSE_SERVICE_URL;
      process.env.COURSE_SERVICE_URL = 'http://127.0.0.1:1'; // nothing listens here
      try {
        const res = await post(withCourse).expect(502);
        expect(res.body.message).toMatch(/course-service is not available/);
        expect(model.docs).toHaveLength(3);
      } finally {
        process.env.COURSE_SERVICE_URL = keep;
      }
    });

    describe('GET /books/course/:courseId (reading list)', () => {
      it('returns { course: {id, title, code}, books }', async () => {
        await model.create({ title: 'Course Book', author: 'A', courseId: COURSE_ID, totalCopies: 1, availableCopies: 1 });
        await model.create({ title: 'Other Course Book', author: 'B', courseId: 'd'.repeat(24), totalCopies: 1, availableCopies: 1 });
        const res = await http().get(`/books/course/${COURSE_ID}`).expect(200);
        expect(res.body.course).toEqual({ id: COURSE_ID, title: 'Software Engineering', code: 'CS301' });
        expect(res.body.books).toHaveLength(1);
        expect(res.body.books[0].title).toBe('Course Book');
        expect(Object.keys(res.body).sort()).toEqual(['books', 'course']);
      });
      it('returns an empty list for a course without books', async () => {
        const res = await http().get(`/books/course/${COURSE_ID}`).expect(200);
        expect(res.body.books).toEqual([]);
      });
      it('is not captured by /books/:id', async () => {
        // if it were, "course" would fail the ObjectId check and the answer would be 400
        await http().get(`/books/course/${COURSE_ID}`).expect(200);
      });
      it('returns 404 when the course does not exist', async () => {
        course.mode = 'notfound';
        await http().get(`/books/course/${COURSE_ID}`).expect(404);
      });
      it('returns 502 when course-service fails', async () => {
        course.mode = 'error';
        await http().get(`/books/course/${COURSE_ID}`).expect(502);
      });
      it('returns 400 for an invalid courseId', async () => {
        await http().get('/books/course/abc').expect(400);
      });
    });
  });

  // ---------------------------------------------------------------- inventory
  describe('PATCH /books/:id/copies', () => {
    const patch = (id: string, b: unknown) =>
      http().patch(`/books/${id}/copies`).set('Authorization', student()).send(b as any);

    it('change -1 lowers availableCopies by one', async () => {
      const id = firstBook('Clean Code')._id; // 2 / 2
      const res = await patch(id, { change: -1 }).expect(200);
      expect(res.body).toMatchObject({ availableCopies: 1, totalCopies: 2 });
    });
    it('change 1 raises availableCopies by one', async () => {
      const id = firstBook('Clean Code')._id;
      await patch(id, { change: -1 }).expect(200);
      const res = await patch(id, { change: 1 }).expect(200);
      expect(res.body.availableCopies).toBe(2);
    });
    it('rejects going below 0 with 400 "No copies available"', async () => {
      const id = firstBook('Design Patterns')._id; // 1 / 1
      await patch(id, { change: -1 }).expect(200);
      const res = await patch(id, { change: -1 }).expect(400);
      expect(res.body.message).toBe('No copies available');
      expect(firstBook('Design Patterns').availableCopies).toBe(0);
    });
    it('rejects going above totalCopies with 400 "No copies available"', async () => {
      const id = firstBook('Clean Code')._id; // already 2 / 2
      const res = await patch(id, { change: 1 }).expect(400);
      expect(res.body.message).toBe('No copies available');
      expect(firstBook('Clean Code').availableCopies).toBe(2);
    });
    it.each([
      ['0', { change: 0 }],
      ['2', { change: 2 }],
      ['-2', { change: -2 }],
      ['"1" as text', { change: '1' }],
      ['null', { change: null }],
      ['missing', {}],
    ])('rejects change = %s with 400', async (_n, b) => {
      const id = firstBook('Clean Code')._id;
      await patch(id, b).expect(400);
      expect(firstBook('Clean Code').availableCopies).toBe(2);
    });
    it('answers 404 for a book that does not exist', async () => {
      await patch(MISSING_ID, { change: -1 }).expect(404);
    });
    it('answers 400 for an invalid ObjectId', async () => {
      await patch('abc', { change: -1 }).expect(400);
    });
    it('uses ONE atomic update with $inc and the limit inside the filter', async () => {
      const id = firstBook('Clean Code')._id;
      await patch(id, { change: -1 }).expect(200);
      await patch(id, { change: 1 }).expect(200);
      const [down, up] = model.updateCalls;
      expect(down.filter).toEqual({ _id: id, availableCopies: { $gt: 0 } });
      expect(down.update).toEqual({ $inc: { availableCopies: -1 } });
      expect(up.filter).toEqual({ _id: id, $expr: { $lt: ['$availableCopies', '$totalCopies'] } });
      expect(up.update).toEqual({ $inc: { availableCopies: 1 } });
    });
    // NOTE: the fake runs on one thread, so this only checks our logic. It is NOT proof that
    // MongoDB is atomic. The real concurrency test is in books.real-db.spec.ts (PENDING).
    it('MOCK concurrency: 10 parallel decrements on a 1-copy book -> only one succeeds', async () => {
      const id = firstBook('Design Patterns')._id;
      const results = await Promise.all(Array.from({ length: 10 }, () => patch(id, { change: -1 })));
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 400)).toHaveLength(9);
      expect(firstBook('Design Patterns').availableCopies).toBe(0);
    });
  });

  // ---------------------------------------------------------------- interceptor
  describe('LoggingInterceptor', () => {
    it('logs "METHOD URL - Xms" and does not change the response body', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
      try {
        const res = await http().get('/books').expect(200);
        expect(Array.isArray(res.body)).toBe(true); // still plain: no { data: ... } wrapper
        const lines = spy.mock.calls.map((c) => String(c[0]));
        expect(lines.some((l) => /^GET \/books - \d+ms$/.test(l))).toBe(true);
      } finally {
        spy.mockRestore();
      }
    });
  });
});
