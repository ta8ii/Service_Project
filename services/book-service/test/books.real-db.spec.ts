/* eslint-disable @typescript-eslint/no-explicit-any */
// REAL DATABASE tests (MongoDB Atlas). They are SKIPPED unless TEST_MONGODB_URI is set.
//
//   $env:TEST_MONGODB_URI = "mongodb+srv://<user>:<password>@<cluster-host>/?retryWrites=true&w=majority"
//   npx jest test/books.real-db.spec.ts
//
// SAFE FOR SHARED DATA: every run uses its OWN database called campus_books_test_<time>_<random>
// (the dbName option overrides the one in the URI) and drops only that database at the end.
// The real "campus_books" database is never opened. course-service is still a local stand-in,
// and the JWT secret is a test-only one, so no team secret is needed.
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Connection } from 'mongoose';
import request from 'supertest';
import { BooksModule } from '../src/books/books.module';
import { BooksService } from '../src/books/books.service';
import { CourseMock, makeToken, startCourseMock, TEST_SECRET } from './helpers';

const URI = process.env.TEST_MONGODB_URI;
const suite = URI ? describe : describe.skip;
const DB_NAME = `campus_books_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

suite('book-service (REAL MongoDB Atlas, isolated test database)', () => {
  let course: CourseMock;
  const apps: INestApplication[] = [];
  const student = () => `Bearer ${makeToken('student')}`;
  const admin = () => `Bearer ${makeToken('admin')}`;

  // Starts a whole app (like "npm run start") on the isolated database
  async function startApp() {
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(URI as string, { dbName: DB_NAME }),
        JwtModule.register({ global: true, secret: TEST_SECRET }),
        BooksModule,
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init(); // runs the seed
    apps.push(app);
    return app;
  }
  const http = (app: INestApplication) => request(app.getHttpServer());

  beforeAll(async () => {
    course = await startCourseMock();
    process.env.COURSE_SERVICE_URL = course.url;
  });

  afterAll(async () => {
    if (apps.length) {
      const connection = apps[0].get<Connection>(getConnectionToken());
      // Safety: only ever drop a database that this test created
      if (connection.name === DB_NAME || connection.db?.databaseName === DB_NAME) {
        await connection.dropDatabase();
      }
    }
    for (const app of apps) await app.close();
    await course.close();
  });

  let app: INestApplication;
  let singleCopyId: string;

  it('connects and seeds exactly 3 books, one with a single copy', async () => {
    app = await startApp();
    const res = await http(app).get('/books').expect(200);
    expect(res.body).toHaveLength(3);
    const single = res.body.find((b: any) => b.totalCopies === 1);
    expect(single).toBeDefined();
    singleCopyId = single._id;
  });

  it('does not duplicate the seed when the service restarts', async () => {
    const second = await startApp(); // a second "start" on the same database
    await second.get(BooksService).onModuleInit();
    const res = await http(second).get('/books').expect(200);
    expect(res.body).toHaveLength(3);
  });

  it('persists a book created by an admin (visible from a freshly started app)', async () => {
    const created = await http(app)
      .post('/books')
      .set('Authorization', admin())
      .send({ title: 'Persisted Book', author: 'Someone', totalCopies: 5 })
      .expect(201);
    const fresh = await startApp();
    const res = await http(fresh).get(`/books/${created.body._id}`).expect(200);
    expect(res.body).toMatchObject({ title: 'Persisted Book', totalCopies: 5, availableCopies: 5 });
  });

  it('stores and lists the books of a course (course-service mocked)', async () => {
    const courseId = course.course._id as string;
    await http(app)
      .post('/books')
      .set('Authorization', admin())
      .send({ title: 'Course Book', author: 'A', totalCopies: 2, courseId })
      .expect(201);
    const res = await http(app).get(`/books/course/${courseId}`).expect(200);
    expect(res.body.course).toMatchObject({ id: courseId, code: 'CS301' });
    expect(res.body.books.map((b: any) => b.title)).toEqual(['Course Book']);
  });

  it('decrements, increments and refuses to go out of range', async () => {
    const patch = (change: unknown) =>
      http(app).patch(`/books/${singleCopyId}/copies`).set('Authorization', student()).send({ change } as any);
    await patch(-1).expect(200);
    const below = await patch(-1).expect(400);
    expect(below.body.message).toBe('No copies available');
    await patch(1).expect(200);
    const above = await patch(1).expect(400);
    expect(above.body.message).toBe('No copies available');
  });

  it('CONCURRENCY: 25 parallel decrements on a 1-copy book -> exactly one succeeds', async () => {
    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        http(app).patch(`/books/${singleCopyId}/copies`).set('Authorization', student()).send({ change: -1 }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 400)).toHaveLength(24);
    const book = await http(app).get(`/books/${singleCopyId}`).expect(200);
    expect(book.body.availableCopies).toBe(0);
  });

  it('CONCURRENCY: 25 parallel increments on an empty 1-copy book -> exactly one succeeds, never above total', async () => {
    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        http(app).patch(`/books/${singleCopyId}/copies`).set('Authorization', student()).send({ change: 1 }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const book = await http(app).get(`/books/${singleCopyId}`).expect(200);
    expect(book.body.availableCopies).toBe(1);
    expect(book.body.availableCopies).toBeLessThanOrEqual(book.body.totalCopies);
  });

  it('CONCURRENCY: 40 parallel decrements on a 5-copy book -> exactly 5 succeed, never negative', async () => {
    const created = await http(app)
      .post('/books')
      .set('Authorization', admin())
      .send({ title: 'Five Copies', author: 'A', totalCopies: 5 })
      .expect(201);
    const id = created.body._id;
    const results = await Promise.all(
      Array.from({ length: 40 }, () =>
        http(app).patch(`/books/${id}/copies`).set('Authorization', student()).send({ change: -1 }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(5);
    expect(results.filter((r) => r.status === 400)).toHaveLength(35);
    const book = await http(app).get(`/books/${id}`).expect(200);
    expect(book.body.availableCopies).toBe(0);
  });

  it('answers 404 for a missing book and 400 for a bad id', async () => {
    await http(app).get(`/books/${'f'.repeat(24)}`).expect(404);
    await http(app).get('/books/xyz').expect(400);
  });
});
