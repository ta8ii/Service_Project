# Student 3: Library (books and borrowings)

Name: Mohamed (Student 3) | Real-time method: **HTTP long polling**

Student 3 also built the shared frontend shell (layout, `lib/api.ts`, `lib/auth.ts`). It is described in [architecture.md](architecture.md).

**Status.** Deployed online. The Postman-style tests and the long-polling test were run locally against MongoDB Atlas with the real auth-service and course-service on 21 December 2026, and all passed. They have not been run on the deployed site.

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `services/book-service`, `services/borrowing-service`, and the shared frontend shell |
| Next.js pages | `/library/about` (SSG), `/library/books/[id]` (ISR), `/library/my` (SSR), `/library/wait/[bookId]` (CSR) |
| Real-time method | HTTP long polling: waiting for a free copy |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor (section 7) |
| Link with a teammate | book-service calls course-service (Student 1) |
| In the admin dashboard | Library tab. It uses `GET /borrowings` (admin only) |

**What I show in the discussion:** one student waits for a borrowed book, another returns it, and the waiting page updates at once.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
| --- | --- | --- | --- |
| book-service | 5005 | `campus_books` | Stores the books and how many copies are free. It checks a course with course-service, and lists the books of a course. |
| borrowing-service | 5006 | `campus_borrowings` | Records who borrowed which book, lets a student return it, and holds the long-polling "wait for a copy" requests. |

They are separate because each one has its own job and its own data. borrowing-service never opens the books database. It asks book-service over HTTP.

## 2. Architecture diagram

```mermaid
flowchart LR
  Browser --> Frontend["Next.js frontend (Vercel)"]
  Frontend --> Gateway["API Gateway :4000"]
  Browser -->|"long polling: GET /api/borrowings/wait/:bookId"| Gateway
  Gateway -->|/books| BS["book-service :5005"]
  Gateway -->|/borrowings| BR["borrowing-service :5006"]
  BS --> BDB[("campus_books")]
  BR --> RDB[("campus_borrowings")]
  BR -->|"PATCH /books/:id/copies, GET /books/:id"| BS
  BS -->|"GET /courses/:id"| CS["course-service :5001 (Student 1)"]
```

Through the gateway, every path below starts with `/api`. For example, `/books` becomes `/api/books`. The gateway removes `/api` and forwards the request. It does not check the token: each service checks it itself.

## 3. API endpoints

### book-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/books` | Public | All books |
| GET | `/books/course/:courseId` | Public | **Integration**: a course and its books (the reading list) |
| GET | `/books/:id` | Public | One book |
| POST | `/books` | Admin | Create a book |
| PATCH | `/books/:id/copies` | Logged in | Change `availableCopies` by -1 or 1. Used by borrowing-service |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `GET /books` | no body | `200` `[{ "_id": "6b24...d96c", "title": "Clean Code", "author": "Robert C. Martin", "totalCopies": 2, "availableCopies": 2, ... }]` |
| `GET /books/:id` | no body | `200` `{ "_id": "6b24...d96c", "title": "Design Patterns", "author": "Erich Gamma", "totalCopies": 1, "availableCopies": 1, "createdAt": "...", "updatedAt": "..." }` |
| `GET /books/course/:courseId` | no body | `200` `{ "course": { "id": "6b25...a1f0", "title": "Software Engineering", "code": "CS301" }, "books": [ { "_id": "6b24...d96c", "title": "Clean Code", ... } ] }` |
| `POST /books` | `{ "title": "Refactoring", "author": "Martin Fowler", "totalCopies": 3, "courseId": "6b25...a1f0" }` (`courseId` is optional) | `201` the new book, with `"availableCopies": 3` |
| `PATCH /books/:id/copies` | `{ "change": -1 }` | `200` the book with one copy less, or `400` `{ "message": "No copies available", "error": "Bad Request", "statusCode": 400 }` |

### borrowing-service

Every endpoint needs a login.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/borrowings` | Logged in | Borrow a book |
| GET | `/borrowings/me` | Logged in | My borrowings, newest first |
| PATCH | `/borrowings/:id/return` | Owner only | Give a book back |
| GET | `/borrowings/wait/:bookId` | Logged in | **Real-time endpoint**: long polling, waits for a free copy |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `POST /borrowings` | `{ "bookId": "6b24...d96c" }` | `201` `{ "_id": "6b26...77c1", "userId": "6b23...0a42", "bookId": "6b24...d96c", "bookTitle": "Design Patterns", "status": "borrowed", "borrowedAt": "2027-01-10T09:30:00.000Z" }`, or `409` `{ "message": "Not available", "error": "Conflict", "statusCode": 409 }` |
| `GET /borrowings/me` | no body | `200` `[{ "_id": "6b26...77c1", "bookTitle": "Design Patterns", "status": "borrowed", ... }]` |
| `PATCH /borrowings/:id/return` | no body | `200` the borrowing with `"status": "returned"` and a `returnedAt` date |
| `GET /borrowings/wait/:bookId` | no body | A copy is free: `200` `{ "available": true, "availableCopies": 1 }` at once. No copy is free: the answer comes later, `{ "available": true }` after a return, or `{ "available": false }` after 25 seconds |

### Errors

| Code | When |
| --- | --- |
| 400 | The body is wrong (for example `change` is not 1 or -1, or `bookId` is not an id), `:id` is not a MongoDB id, a copy count would go below 0 or above the total (`No copies available`), the course does not exist when creating a book (`Course not found`), or the borrowing is already returned (`Already returned`) |
| 401 | No token, or the token is invalid or expired |
| 403 | A student creates a book, or returns a book of another student |
| 404 | The book, the borrowing or the course does not exist |
| 409 | The book cannot be borrowed now (`Not available`): no copy is free, the book does not exist, or book-service does not answer |
| 502 | The other service did not answer correctly while returning a book or waiting (`book-service is not available right now`), or while checking a course (`course-service is not available right now`). A failure is never treated as success |


**Admin list endpoints** (added for the admin dashboard, `JwtAuthGuard` + `RolesGuard`): `GET /borrowings` (borrowing-service).

## 4. Database schemas

### `books` collection (database `campus_books`)

| Field | Type | Rules |
| --- | --- | --- |
| `title` | String | required |
| `author` | String | required |
| `courseId` | String | optional, the id of a course in course-service. It is checked when the book is created |
| `totalCopies` | Number | required, at least 1 |
| `availableCopies` | Number | required, at least 0. Starts equal to `totalCopies`. Never below 0 and never above `totalCopies` |
| `createdAt`, `updatedAt` | Date | added automatically |

When the collection is empty, the service adds 3 demo books once: _Introduction to Algorithms_ (3 copies), _Clean Code_ (2 copies) and _Design Patterns_ (**1 copy**, the book for the borrowing and long-polling demo). They have no `courseId`.

### `borrowings` collection (database `campus_borrowings`)

| Field | Type | Rules |
| --- | --- | --- |
| `userId` | String | required, taken from the login token (`sub`) |
| `bookId` | String | required |
| `bookTitle` | String | copied from the book when it is borrowed |
| `status` | String | `borrowed` or `returned`, default `borrowed` |
| `borrowedAt` | Date | default: now |
| `returnedAt` | Date | optional, set when the book is returned |

### Request rules (DTOs)

- `CreateBookDto`: `title` and `author` are not empty (spaces are cut off), `courseId` is optional and must be a MongoDB id, `totalCopies` is a whole number of at least 1. Other fields are removed.
- `UpdateCopiesDto`: `change` is exactly `1` or `-1`.
- `CreateBorrowingDto`: `bookId` is a MongoDB id.

## 5. Real-time feature: HTTP long polling

**What it does.** The page `/library/wait/:bookId` has a "Borrow" button. If no copy is free, the page says "Waiting for a copy..." and shows "Available now!" as soon as another student returns the book.

**Method.** The browser sends `GET /api/borrowings/wait/:bookId`. If a copy is free, the server answers at once. If not, the server **keeps the request open** and answers only when a copy is returned, or after 25 seconds. After a timeout the browser simply asks again.

**Why I chose it.**
- The student waits for **one specific event that is rare**: a copy of one book coming back.
- It needs far fewer requests than short polling, which would ask every few seconds and almost always hear "no".
- It is plain HTTP, so it works through the gateway with no extra setup.

**The disadvantage.** Every waiting browser holds one open request. The list of waiting requests is kept in the memory of the borrowing-service process, so a return wakes only the requests of the same process. One instance of the service, as in our setup, is enough.

**Event flow.**

```mermaid
sequenceDiagram
  participant B as Browser B (waits)
  participant A as Browser A (returns)
  participant G as Gateway
  participant R as borrowing-service
  participant K as book-service
  B->>G: GET /api/borrowings/wait/:bookId
  G->>R: GET /borrowings/wait/:bookId
  R->>K: GET /books/:bookId
  K-->>R: availableCopies: 0
  Note over R: the request is kept open in a list for this bookId
  A->>G: PATCH /api/borrowings/:id/return
  G->>R: PATCH /borrowings/:id/return
  R->>K: PATCH /books/:bookId/copies { change: 1 }
  Note over R: wake up every request waiting for this bookId
  R-->>B: { "available": true }
  B->>B: show "Available now!" and enable Borrow
```

How the server cleans up: the waiting request is removed from the list when it is answered, when 25 seconds pass, or when the browser disconnects. The browser stops its loop when the user leaves the page. The server puts the request on the list **before** it asks book-service, so a return that happens in between is not missed.

**How to test it.**
1. Log in as student 1 in browser A. Open the book _Design Patterns_ (it has one copy), press "Borrow this book", then "Borrow".
2. Log in as a different student in browser B (a private window). Open the same wait page and press "Borrow". It answers 409, and the page shows "Waiting for a copy...". In the developer tools (F12, Network tab) one `wait` request stays pending.
3. In browser A, open "My borrowings" and press "Return" for the book.
4. Browser B changes at once to "Available now!", without a refresh. Press "Borrow" in B to take the copy.
5. To see the timeout, leave browser B waiting for 25 seconds. The `wait` request ends with `{ "available": false }`, and the page sends a new one.

**Result (21 December 2026, local services, Atlas database):** the waiting request was answered by the return (3.6 s after it was sent, the return was made 3 s after it), the page changed to "Available now!", and a wait with no return ended with `{ "available": false }` after 25.0 s.

## 6. Next.js pages

| Page | File | Method | Reason |
| --- | --- | --- | --- |
| `/library/about` | `pages/library/about.tsx` | **SSG**: `getStaticProps` without `revalidate` | The library rules rarely change, so one HTML file made at build time is enough. It also shows the total number of books |
| `/library/books/:id` | `pages/library/books/[id].tsx` | **ISR**: `getStaticPaths` (`fallback: "blocking"`) + `getStaticProps` with `revalidate: 60` | The copies of a book change sometimes. The page is fast, and refreshed at most once a minute |
| `/library/my` | `pages/library/my.tsx` | **SSR**: `getServerSideProps` | The page is private and different for each student. The server reads the `token` cookie, and sends visitors without a login to `/login` |
| `/library/wait/:bookId` | `pages/library/wait/[bookId].tsx` | **CSR**: `useEffect` and the browser's requests | The data changes all the time, so the browser asks the server by itself. This page runs the long-polling loop |

If the API is down during `npm run build`, the pages still build: the about page shows no numbers, and a book page shows "We could not load this book" and tries again after 10 seconds.

Proof: `npm run build` prints each page with its type. `●` is SSG or ISR, `ƒ` is SSR, and `○` is the CSR page, which has no server data.

## 7. NestJS components

Paths start from `services/book-service/src/` and `services/borrowing-service/src/`.

| Component | book-service | borrowing-service | Used for |
| --- | --- | --- | --- |
| Module | `app.module.ts`, `books/books.module.ts` | `app.module.ts`, `borrowings/borrowings.module.ts` | Groups the parts of the app |
| Controller | `books/books.controller.ts` | `borrowings/borrowings.controller.ts` | Connects URLs to methods |
| Service | `books/books.service.ts` | `borrowings/borrowings.service.ts` | Business logic, database and HTTP calls. In borrowing-service it also holds the list of waiting requests |
| Schema | `books/schemas/books.schema.ts` | `borrowings/schemas/borrowings.schema.ts` | Shape of the documents |
| DTO | `books/dto/create-books.dto.ts`, `books/dto/update-copies.dto.ts` | `borrowings/dto/create-borrowings.dto.ts` | Rules for the request body |
| Pipe (custom) | `common/pipes/parse-object-id.pipe.ts` | same path | 400 if `:id`, `:courseId` or `:bookId` is not a MongoDB id |
| Pipe (built-in) | `ValidationPipe` in `main.ts` | same path | Checks the body against the DTO |
| Interceptor | `common/interceptors/logging.interceptor.ts` | same path | Prints the method, URL and time |
| Guard | `common/guards/jwt-auth.guard.ts` | same path | Is the user logged in? |
| Guard | `common/guards/roles.guard.ts` | same path | Is the user an admin? Used by `POST /books`, and in borrowing-service by `GET /borrowings` (the admin dashboard) |
| Decorator | `common/decorators/roles.decorator.ts` | same path | `@Roles('admin')` |

Other tools: `@nestjs/jwt` (checks the token with the shared `JWT_SECRET`, HS256 only), `@nestjs/mongoose` (the database), and `axios` (calls to other services).

Order of a request: **guard → interceptor → pipe → controller → service**, then back through the interceptor. A request that a guard rejects is therefore not printed in the log.

**Inventory rule (book-service).** `PATCH /books/:id/copies` uses one `findOneAndUpdate` with `$inc`. The limit is inside the filter: `availableCopies > 0` to take a copy, and `availableCopies < totalCopies` to give one back. MongoDB checks the rule and changes the number in one step, so when two students want the last copy at the same time, only one gets it.

## 8. Integration with a teammate's service

**book-service → course-service (Student 1).**
- `POST /books` with a `courseId` calls `GET {COURSE_SERVICE_URL}/courses/:courseId` with axios and forwards the user's `Authorization` header. If course-service answers 404, the book is not created (400 `Course not found`).
- `GET /books/course/:courseId` calls the same URL and returns `{ course: { id, title, code }, books }`.
- If course-service is down or answers with an error, my service answers 502. It never treats a failure as "the course is valid". The code is `fetchCourse()` in `books.service.ts`.
- The code expects the course to have an id (`_id` or `id`), a `title` and a `code`.
- Tested against the real course-service: the reading list of a course returns the course and its books, and creating a book with an unknown course id answers 400.

**Between my own services.** To borrow a book, borrowing-service calls book-service and forwards the user's `Authorization` header:

1. `PATCH {BOOK_SERVICE_URL}/books/:bookId/copies` with `{ "change": -1 }`. If this fails for any reason (no copy, no such book, or book-service does not answer), the answer is 409 `Not available`, as the contract says.
2. `GET {BOOK_SERVICE_URL}/books/:bookId` to copy the title.
3. Save the borrowing. If steps 2 or 3 fail, give the copy back with `{ "change": 1 }`.

To return a book, the status changes from `borrowed` to `returned` in one database step (so two clicks cannot give two copies back). Then borrowing-service sends `{ "change": 1 }` to book-service and wakes the waiting requests. If book-service fails, the status goes back to `borrowed`.

**Teammates who use my service.** Nobody else calls book-service or borrowing-service. The gateway already forwards `/api/books` and `/api/borrowings` to them. The shared login token comes from auth-service (Student 1).

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| book-service, borrowing-service, inside the Railway service `shop` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/library/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

Environment variable names (the values are never written in GitHub):
- book-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `COURSE_SERVICE_URL`
- borrowing-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `BOOK_SERVICE_URL`
- frontend: `NEXT_PUBLIC_GATEWAY_URL`, `GATEWAY_URL`

## 10. How to run and test locally

You need Node.js 20.19 or newer, and a MongoDB Atlas database.

1. In `services/book-service`, copy `.env.example` to `.env` and fill in the values. The database name in `MONGODB_URI` must be `campus_books`. Then run `npm install` and `npm run start:dev`. The 3 demo books are added the first time.
2. In `services/borrowing-service`, do the same. The database name must be `campus_borrowings`, and `BOOK_SERVICE_URL` is `http://localhost:5005`.
3. Start the gateway, auth-service and course-service (Student 1).
4. In `frontend`, copy `.env.example` to `.env.local`. Then run `npm install` and `npm run dev`, and open http://localhost:3000/library/about.

`npm run dev` rebuilds every page on each visit. To see the real SSG and ISR behaviour, use `npm run build` and then `npm start`.

Checks in each service folder: `npm run lint`, `npm run typecheck` and `npm run build`.

Automated tests in `services/book-service`: `npm test` runs the mocked tests (no database, course-service is a local stand-in). A second file, `test/books.real-db.spec.ts`, runs against MongoDB Atlas only when `TEST_MONGODB_URI` is set. It uses its own temporary database and deletes it at the end. borrowing-service has no automated tests yet.

Tests in Postman (through the gateway, `http://localhost:4000`). Use the token of a logged-in student, or of an admin where it says admin:

| Test | Expected result |
| --- | --- |
| `GET /api/books` | 200, with the 3 demo books |
| `GET /api/books/abc` | 400, not a valid id |
| `POST /api/books` as a student | 403 |
| `POST /api/books` without a login | 401 |
| `POST /api/books` as admin, with `totalCopies: 0` | 400 |
| `PATCH /api/books/:id/copies` with `{ "change": 2 }` | 400 |
| `POST /api/borrowings` with the 1-copy book | 201, and `GET /api/books/:id` then shows `availableCopies` 0 |
| The same request by another student | 409, `Not available` |
| `GET /api/borrowings/me` | 200, newest first |
| `PATCH /api/borrowings/:id/return` by another student | 403 |
| `PATCH /api/borrowings/:id/return` by the owner | 200, and `GET /api/books/:id` shows `availableCopies` 1 again |
| The same return again | 400, `Already returned` |
| `GET /api/borrowings/wait/:bookId` for a book with a free copy | 200 at once, `{ "available": true, ... }` |

For the two students in the real-time test, register two different accounts.

**Result (21 December 2026):** the tests in the table passed against the local services. `npm test` in `book-service`: 58 passed, 9 skipped (the real-database file, which needs `TEST_MONGODB_URI`).

### Screenshots

Taken on 21 December 2026 from the local app (`npm run dev`) with two test students.

**SSG: about page**

![About page](screenshots/library-1-about-ssg.png)

**ISR: book page**

![Book page](screenshots/library-2-book-isr.png)

**CSR and long polling: student B is waiting**

![Waiting for a copy](screenshots/library-3-wait-csr.png)

**Long polling: the same page after student A returned the book**

![Available now](screenshots/library-5-wait-available.png)

**SSR: my borrowings (student A)**

![My borrowings](screenshots/library-4-my-ssr.png)
