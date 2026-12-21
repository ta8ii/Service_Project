# Student 1 (Omar) - Auth, Courses and Enrollments

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `auth-service`, `services/course-service`, `services/enrollment-service` |
| Next.js pages | `/courses/about` (SSG), `/courses/[id]` (ISR), `/courses/my` (SSR), `/courses/live/[id]` (CSR) |
| Real-time method | Server-Sent Events: live course seats |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor (section 7) |
| Link with a teammate | enrollment-service calls group-service (Student 5) |
| In the admin dashboard | Seats, Enrollments and Users tabs. They use `GET /enrollments` and `GET /auth/users` (admin only) |

**What I show in the discussion:** log in, enroll in a course, and watch the seat count change in another window without a reload.

## 1. Overview of my microservices

| Service | Port | Database | Job |
| --- | --- | --- | --- |
| auth-service (shared component) | 4001 | `campus_auth` | Register, login, issue the JWT used by every service |
| course-service | 5001 | `campus_courses` | Course catalogue, seat counting, live seats stream (SSE) |
| enrollment-service | 5002 | `campus_enrollments` | Enroll / unenroll students, connects courses with chat groups |

Each service is an independent NestJS app with its own `package.json`, `.env` and MongoDB database.
A service never reads another service's database; it calls its HTTP API.

## 2. Architecture diagram

```mermaid
flowchart LR
  FE["Next.js frontend :3000"] -->|"HTTP + SSE"| GW["API Gateway :4000"]
  GW -->|/auth| AUTH["auth-service :4001"]
  GW -->|/courses| COURSE["course-service :5001"]
  GW -->|/enrollments| ENR["enrollment-service :5002"]
  ENR -->|"GET /courses/:id, PATCH /courses/:id/seats"| COURSE
  ENR -->|"POST /groups/join"| GROUP["group-service :5009 (Student 5)"]
  GROUP -->|"GET /enrollments/check"| ENR
  AUTH --> DB1[("campus_auth")]
  COURSE --> DB2[("campus_courses")]
  ENR --> DB3[("campus_enrollments")]
```

## 3. API endpoints

Through the gateway, add `/api` in front of the path (`http://localhost:4000/api/courses`).
"JWT" means the header `Authorization: Bearer <token>` is required.

Errors have the NestJS shape: `{ "statusCode": 409, "message": "...", "error": "Conflict" }`.

### auth-service

| Method | Path | Access | Purpose | Request example | Response example |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/register` | public | Create a student account | `{ "name": "Omar", "email": "omar@campus.edu", "password": "secret1" }` | 201 `{ "accessToken": "eyJ...", "user": { "id": "6b26...", "name": "Omar", "email": "omar@campus.edu", "role": "student" } }`; 409 if the email exists |
| POST | `/auth/login` | public | Log in | `{ "email": "omar@campus.edu", "password": "secret1" }` | 200, same shape as register; 401 on wrong credentials |
| GET | `/auth/me` | JWT | Current user | - | 200 `{ "id": "6b26...", "name": "Omar", "email": "omar@campus.edu", "role": "student" }` |

### course-service

| Method | Path | Access | Purpose | Request example | Response example |
| --- | --- | --- | --- | --- | --- |
| GET | `/courses` | public | List courses | - | 200 `[{ "_id": "6b26...", "code": "CS425", "title": "Service-Oriented Computing", "instructor": "...", "capacity": 5, "enrolledCount": 0 }]` |
| GET | `/courses/:id` | public | One course | - | 200 course; 400 invalid id; 404 missing |
| POST | `/courses` | JWT, admin | Create a course | `{ "title": "Databases", "code": "CS302", "instructor": "Dr. Sara", "capacity": 25 }` | 201 course; 403 if not admin; 409 if the code exists |
| PATCH | `/courses/:id/seats` | JWT | Take (1) or release (-1) a seat | `{ "change": 1 }` | 200 updated course; 400 `Course is full` |
| GET | `/courses/:id/seats/stream` | public | Live seats (SSE) | - | `data: {"courseId":"6b26...","enrolledCount":1,"capacity":5,"seatsLeft":4}` |

### enrollment-service

| Method | Path | Access | Purpose | Request example | Response example |
| --- | --- | --- | --- | --- | --- |
| POST | `/enrollments` | JWT | Enroll in a course | `{ "courseId": "6b26..." }` | 201 `{ "_id": "6b27...", "userId": "...", "userName": "Omar", "courseId": "6b26...", "courseTitle": "Service-Oriented Computing" }`; 404 no course; 409 already enrolled; 400 full |
| GET | `/enrollments/me` | JWT | My enrollments | - | 200 array of enrollments |
| DELETE | `/enrollments/:id` | JWT, owner | Unenroll | - | 204 no body; 403 if not the owner; 404 missing |
| GET | `/enrollments/check?courseId=...&userId=...` | JWT | Is this user enrolled? (used by group-service) | - | 200 `{ "enrolled": true }` |


**Admin list endpoints** (added for the admin dashboard, `JwtAuthGuard` + `RolesGuard`): `GET /enrollments` (enrollment-service) and `GET /auth/users` (auth-service).

## 4. Database schemas

All collections also have `createdAt` and `updatedAt` (`timestamps: true`).

**campus_auth.users**

| Field | Type | Rules |
| --- | --- | --- |
| name | string | required |
| email | string | required, unique, lowercase |
| passwordHash | string | required (bcrypt, 10 rounds), never returned by the API |
| role | string | `student` or `admin`, default `student` |

**campus_courses.courses**

| Field | Type | Rules |
| --- | --- | --- |
| title | string | required |
| code | string | required, unique |
| instructor | string | required |
| description | string | optional |
| capacity | number | required, min 1 |
| enrolledCount | number | default 0 |

**campus_enrollments.enrollments**

| Field | Type | Rules |
| --- | --- | --- |
| userId | string | required |
| userName | string | copied from the JWT |
| courseId | string | required |
| courseTitle | string | copied from course-service |

Unique compound index: `{ userId: 1, courseId: 1 }`.

## 5. Real-time feature: live seats (SSE)

**Method:** Server-Sent Events with the NestJS `@Sse` decorator and an RxJS `Subject`.

**Why SSE:**
- Updates go only one way, from server to client, so a WebSocket is not needed.
- The browser's `EventSource` reconnects automatically.
- It works over plain HTTP, so it passes through the gateway like any other request.

**Event flow:**

```mermaid
sequenceDiagram
  participant A as Browser A
  participant E as enrollment-service
  participant C as course-service
  participant B as Browser B
  B->>C: GET /courses/:id/seats/stream
  C-->>B: current numbers
  A->>E: POST /enrollments
  E->>C: PATCH /courses/:id/seats (change 1)
  C->>C: atomic $inc, then Subject.next(event)
  C-->>B: SSE event with the new seatsLeft
  E-->>A: 201 enrollment
```

The stream sends the current numbers first, then the `Subject` filtered by `courseId`.
The capacity check and the `$inc` are one MongoDB operation, so two students cannot take the same last seat.

**How to test:**
1. Open `/courses/live/<courseId>` in two browsers. Log in on one of them.
2. Click Enroll there. The other one updates without a refresh.

Or from a terminal (`curl.exe` in PowerShell):

```
curl -N http://localhost:4000/api/courses/<courseId>/seats/stream
```

**Limit:** the `Subject` is in memory, so this works with one running instance of course-service.
More instances would need a shared broker such as Redis.

## 6. Next.js pages

| Page | Rendering | Reason |
| --- | --- | --- |
| `/courses/about` | SSG (`getStaticProps`, no revalidate) | Content rarely changes; built once and served fast. A new course appears after the next build. |
| `/courses/[id]` | ISR (`revalidate: 60`, `fallback: 'blocking'`) | Details change sometimes; the page stays static but is refreshed at most once a minute. |
| `/courses/my` | SSR (`getServerSideProps`) | Personal data; needs the `token` cookie of each request. Redirects to `/login` without it. |
| `/courses/live/[id]` | CSR (`useEffect` + `EventSource`) | Live data that only exists in the browser; no reason to pre-render it. |

## 7. NestJS building blocks

Paths are relative to `services/course-service/` and `services/enrollment-service/`.

| Building block | course-service | enrollment-service |
| --- | --- | --- |
| Module | `src/courses/courses.module.ts`, `src/app.module.ts` | `src/enrollments/enrollments.module.ts`, `src/app.module.ts` |
| Controller | `src/courses/courses.controller.ts` | `src/enrollments/enrollments.controller.ts` |
| Service | `src/courses/courses.service.ts` | `src/enrollments/enrollments.service.ts` |
| Mongoose schema | `src/courses/schemas/courses.schema.ts` | `src/enrollments/schemas/enrollments.schema.ts` |
| DTOs | `src/courses/dto/create-courses.dto.ts`, `src/courses/dto/update-seats.dto.ts` | `src/enrollments/dto/create-enrollments.dto.ts` |
| Custom pipe | `src/common/pipes/parse-object-id.pipe.ts`, used on every `:id` | same path, used on `DELETE :id` and the `check` query |
| ValidationPipe (global) | `src/main.ts` | `src/main.ts` |
| Interceptor (global) | `src/common/interceptors/logging.interceptor.ts` | same path |
| JWT guard | `src/common/guards/jwt-auth.guard.ts`, used on POST and PATCH | same path, used on the whole controller |
| Roles guard | `src/common/guards/roles.guard.ts`, used on `POST /courses` | same path, used on `GET /enrollments` |
| Custom decorator | `src/common/decorators/roles.decorator.ts`, `@Roles('admin')` | same path, used on `GET /enrollments` |
| SSE | `@Sse(':id/seats/stream')` in `src/courses/courses.controller.ts` | - |

auth-service uses the same `src/common/` folder, plus `src/auth/` (`auth.module.ts`, `auth.controller.ts`,
`auth.service.ts`, `schemas/user.schema.ts`, `dto/register.dto.ts`, `dto/login.dto.ts`).

## 8. Integration with teammate service (group-service, Student 5)

**I call:** `POST {GROUP_SERVICE_URL}/groups/join` with `{ courseId, courseTitle }` after an enrollment is saved.
It uses axios and forwards the student's `Authorization` header, so group-service knows who joins.
If the call fails or takes more than 5 seconds, enrollment-service logs a warning and still returns 201.
That student is enrolled but is not added to the group automatically.

**Student 5 calls:** `GET /enrollments/check?courseId=...&userId=...`, which returns `{ enrolled: boolean }`.

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| auth-service, course-service, enrollment-service, inside the Railway service `core` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/courses/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

## 10. How to run and test locally

1. Start MongoDB locally, or use an Atlas connection string.
2. In each of the three service folders, copy `.env.example` to `.env`. Use the **same** `JWT_SECRET` everywhere.
3. In each service folder, in its own terminal: `npm install`, then `npm run start:dev`.
4. Start the gateway (port 4000). The frontend needs it.
5. In `frontend/`, copy `.env.example` to `.env.local`, then `npm install` and `npm run dev`.
6. Open `http://localhost:3000/courses/about`.

On first start, auth-service creates `admin@campus.edu` / `Admin123!` and course-service creates 3 courses.

Postman order: register or login, copy `accessToken` into the Bearer token field, `GET /courses`,
`POST /enrollments`, `GET /enrollments/me`, `DELETE /enrollments/:id`.

### Screenshots

TODO: Postman requests, the four pages, and the live page in two browsers.
