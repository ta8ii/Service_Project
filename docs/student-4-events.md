# Student 4: Events and tickets

Name: Sandra Philip (User 4) | Real-time method: **HTTP short polling**

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `services/event-service`, `services/ticket-service` |
| Next.js pages | `/events/about` (SSG), `/events/[id]` (ISR), `/events/my-tickets` (SSR), `/events/live/[id]` (CSR) |
| Real-time method | HTTP short polling: live ticket counters |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor (section 7) |
| Link with a teammate | event-service calls trip-service (Student 6) |
| In the admin dashboard | Tickets tab with the Check in button. It uses `GET /tickets` (admin only) |

**What I show in the discussion:** open the live page of an event, buy a ticket elsewhere, and watch the counters change within 5 seconds.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
| --- | --- | --- | --- |
| event-service | 5007 | `campus_events` | Stores the events and their counters: tickets left and students attended. It also shows the buses to an event. |
| ticket-service | 5008 | `campus_tickets` | Gives a student a ticket with a unique code, lists the student's tickets, and lets an admin check a ticket in. |

They are separate because each one has its own job and its own data. ticket-service never opens the events database. It asks event-service over HTTP.

## 2. Architecture diagram

```mermaid
flowchart LR
  Browser --> Frontend["Next.js frontend (Vercel)"]
  Browser -->|"every 5 s: GET /api/events/:id/stats"| Gateway["API Gateway :4000"]
  Frontend --> Gateway
  Gateway -->|/events| ES["event-service :5007"]
  Gateway -->|/tickets| TS["ticket-service :5008"]
  ES --> EDB[("campus_events")]
  TS --> TDB[("campus_tickets")]
  TS -->|"PATCH /events/:id/tickets and /attendance"| ES
  ES -->|"GET /trips?eventId="| TRIP["trip-service :5012 (Student 6)"]
  TRIP --> TRDB[("campus_trips")]
```

Through the gateway, every path below starts with `/api`. For example, `/events` becomes `/api/events`.

## 3. API endpoints

### event-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/events` | Public | Upcoming events, nearest first |
| GET | `/events/:id` | Public | One event |
| POST | `/events` | Admin | Create an event |
| PATCH | `/events/:id/tickets` | Logged in | Change `ticketsLeft` by -1 or 1. Used by ticket-service |
| PATCH | `/events/:id/attendance` | Logged in | Add 1 to `attendedCount`. Used by ticket-service |
| GET | `/events/:id/stats` | Public | **Real-time endpoint**: the live numbers |
| GET | `/events/:id/trips` | Public | **Integration**: buses to this event |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `GET /events` | no body | `200` `[{ "_id": "6b24...d96c", "title": "Tech Talk: AI on Campus", "ticketsLeft": 10, ... }]` |
| `GET /events/:id` | no body | `200` `{ "_id": "6b24...d96c", "title": "Tech Talk: AI on Campus", "description": "A short talk...", "location": "Main Auditorium", "date": "2027-02-15T19:52:00.063Z", "totalTickets": 10, "ticketsLeft": 10, "attendedCount": 0, "createdAt": "...", "updatedAt": "..." }` |
| `POST /events` | `{ "title": "Career Day", "location": "Hall B", "date": "2027-03-01T10:00:00Z", "totalTickets": 50 }` | `201` the new event, with `"ticketsLeft": 50` |
| `PATCH /events/:id/tickets` | `{ "change": -1 }` | `200` the event with one ticket less, or `400` `{ "message": "Sold out", "error": "Bad Request", "statusCode": 400 }` |
| `PATCH /events/:id/attendance` | no body | `200` the event with `attendedCount` + 1 |
| `GET /events/:id/stats` | no body | `200` `{ "ticketsLeft": 8, "totalTickets": 10, "sold": 2, "attendedCount": 0, "updatedAt": "2026-12-17T19:52:00.069Z" }` |
| `GET /events/:id/trips` | no body | `200` `{ "event": { "id": "6b24...d96c", "title": "Tech Talk: AI on Campus" }, "trips": [ ... ] }`, or `502` if trip-service does not answer |

### ticket-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/tickets` | Logged in | Get a ticket |
| GET | `/tickets/me` | Logged in | My tickets, newest first |
| PATCH | `/tickets/:id/checkin` | Admin | Mark the ticket as used and count the attendance |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `POST /tickets` | `{ "eventId": "6b243d6037986895f531d96c" }` | `201` `{ "_id": "6b24...07e5", "userId": "2222...2222", "eventId": "6b24...d96c", "eventTitle": "Tech Talk: AI on Campus", "code": "TCK-R5BDLK", "checkedIn": false, "createdAt": "...", "updatedAt": "..." }` |
| `GET /tickets/me` | no body | `200` a list of tickets like the one above |
| `PATCH /tickets/:id/checkin` | no body | `200` the ticket with `"checkedIn": true` |

### Errors

| Code | When |
| --- | --- |
| 400 | Wrong body, wrong id format, or the ticket is already checked in |
| 401 | No token, or the token is wrong or expired |
| 403 | A student calls an admin route |
| 404 | The event or the ticket does not exist |
| 409 | Sold out, or the student already has a ticket for this event |
| 502 | The other service did not answer |


**Admin list endpoints** (added for the admin dashboard, `JwtAuthGuard` + `RolesGuard`): `GET /tickets` (ticket-service).

## 4. Database schemas

### `events` collection (database `campus_events`)

| Field | Type | Rules |
| --- | --- | --- |
| `title` | String | required |
| `description` | String | optional |
| `location` | String | required |
| `date` | Date | required |
| `totalTickets` | Number | required, at least 1 |
| `ticketsLeft` | Number | required, starts equal to `totalTickets` |
| `attendedCount` | Number | default 0 |
| `createdAt`, `updatedAt` | Date | added automatically |

### `tickets` collection (database `campus_tickets`)

| Field | Type | Rules |
| --- | --- | --- |
| `userId` | String | required, taken from the login token |
| `eventId` | String | required |
| `eventTitle` | String | copied from the event |
| `code` | String | required, unique, for example `TCK-R5BDLK` |
| `checkedIn` | Boolean | default false |
| `createdAt`, `updatedAt` | Date | added automatically |

`userId` + `eventId` together are unique, so a student can have only one ticket per event.

## 5. Real-time feature: HTTP short polling

**What it does.** The page `/events/live/:id` shows the tickets left, sold and attended. It updates by itself.

**Method.** The browser sends a normal GET request every 5 seconds and draws the new numbers.

**Why I chose it.**
- The numbers change often, but a delay of a few seconds is fine.
- It is the simplest method. It needs only normal HTTP, so it works everywhere.
- The server does not keep a connection open for each visitor.

**The disadvantage.** Many requests bring no new information. To keep them cheap, `/stats` reads only 4 fields and uses `.lean()`.

**Event flow.**

```mermaid
sequenceDiagram
  participant B as Browser (live page)
  participant G as Gateway
  participant E as event-service
  loop every 5 seconds
    B->>G: GET /api/events/:id/stats
    G->>E: GET /events/:id/stats
    E-->>B: ticketsLeft, sold, attendedCount
    B->>B: draw the numbers and "Last updated"
  end
```

When the user leaves the page, `clearInterval` stops the requests.

**How to test it.**
1. Open `/events/live/<eventId>` in browser A.
2. Open the browser's developer tools (F12), then the Network tab. A new `stats` request appears every 5 seconds.
3. Log in as another student in browser B (or a private window) and press "Get ticket" for the same event.
4. Browser A shows the new numbers within 5 seconds, without a refresh.

## 6. Next.js pages

| Page | File | Method | Reason |
| --- | --- | --- | --- |
| `/events/about` | `pages/events/about.tsx` | **SSG**: `getStaticProps` without `revalidate` | The ticket rules rarely change, so one HTML file made at build time is enough |
| `/events/:id` | `pages/events/[id].tsx` | **ISR**: `getStaticPaths` + `getStaticProps` with `revalidate: 60` | Event details change sometimes. The page is fast, and refreshed at most once a minute |
| `/events/my-tickets` | `pages/events/my-tickets.tsx` | **SSR**: `getServerSideProps` | The page is private and different for each student. The server reads the `token` cookie, and sends visitors without a login to `/login` |
| `/events/live/:id` | `pages/events/live/[id].tsx` | **CSR**: `useEffect` | The data changes all the time, so the browser loads it |

Proof: `npm run build` prints each page with its type. `●` is SSG or ISR (the ISR page also shows `1m`), `ƒ` is SSR, and `○` is the CSR page, which has no server data.

## 7. NestJS components

Paths start from `services/event-service/src/` and `services/ticket-service/src/`.

| Component | event-service | ticket-service | Used for |
| --- | --- | --- | --- |
| Module | `app.module.ts`, `events/events.module.ts` | `app.module.ts`, `tickets/tickets.module.ts` | Groups the parts of the app |
| Controller | `events/events.controller.ts` | `tickets/tickets.controller.ts` | Connects URLs to methods |
| Service | `events/events.service.ts` | `tickets/tickets.service.ts` | Business logic, database and HTTP calls |
| Schema | `events/schemas/events.schema.ts` | `tickets/schemas/tickets.schema.ts` | Shape of the documents |
| DTO | `events/dto/create-events.dto.ts`, `events/dto/update-tickets.dto.ts` | `tickets/dto/create-tickets.dto.ts` | Rules for the request body |
| Pipe (custom) | `common/pipes/parse-object-id.pipe.ts` | same path | 400 if `:id` is not a MongoDB id |
| Pipe (built-in) | `ValidationPipe` in `main.ts` | same path | Checks the body against the DTO |
| Interceptor | `common/interceptors/logging.interceptor.ts` | same path | Prints the method, URL and time |
| Guard | `common/guards/jwt-auth.guard.ts` | same path | Is the user logged in? |
| Guard | `common/guards/roles.guard.ts` | same path | Is the user an admin? |
| Decorator | `common/decorators/roles.decorator.ts` | same path | `@Roles('admin')` |

Order of a request: **guard → interceptor → pipe → controller → service**, then back through the interceptor. A request that a guard rejects is therefore not printed in the log.

## 8. Integration with a teammate's service

**event-service → trip-service (Student 6).** `GET /events/:id/trips` calls `GET {TRIP_SERVICE_URL}/trips?eventId=<id>` with axios and returns the event together with its buses. The page `/events/:id` shows them. The code is `getTrips()` in `events.service.ts`. If trip-service is down, my service answers 502, and the page still shows the event with the text "Bus information is not available right now."

**Teammates who use my service.** order-service (Student 2) and trip-service (Student 6) call `GET /events/:id` to check that an event exists and to read its title.

**Between my own services.** To give a ticket, ticket-service calls `PATCH /events/:id/tickets` and forwards the user's `Authorization` header:

1. Check that the student has no ticket for this event.
2. Ask event-service to take one ticket. If none is left, answer 409.
3. Save the ticket. If saving fails, give the ticket back with `{ "change": 1 }`.

event-service checks `ticketsLeft > 0` and subtracts 1 in one database step. When two students want the last ticket at the same time, only one gets it.

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| event-service, ticket-service, inside the Railway service `shop` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/events/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

Environment variable names:
- event-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `TRIP_SERVICE_URL`
- ticket-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `EVENT_SERVICE_URL`
- frontend: `NEXT_PUBLIC_GATEWAY_URL`, `GATEWAY_URL`

## 10. How to run and test locally

You need Node.js 20.19 or newer, and a MongoDB database (Atlas or local).

1. In `services/event-service`, copy `.env.example` to `.env` and fill in the values. Then run `npm install` and `npm run start:dev`.
2. Do the same in `services/ticket-service`.
3. Start the gateway, auth-service and trip-service.
4. In `frontend`, copy `.env.example` to `.env.local`. Then run `npm install` and `npm run dev`, and open http://localhost:3000/events/about.

`npm run dev` rebuilds every page on each visit. To see the real SSG and ISR behaviour, use `npm run build` and then `npm start`.

Tests in Postman (through the gateway, `http://localhost:4000`):

| Test | Expected result |
| --- | --- |
| `GET /api/events` | 200, with the 2 demo events |
| `GET /api/events/abc` | 400, not a valid id |
| `POST /api/events` as a student | 403 |
| `POST /api/tickets` without a login | 401 |
| `POST /api/tickets` as a student | 201, with a ticket code |
| The same request again | 409, you already have a ticket |
| `PATCH /api/tickets/:id/checkin` as admin | 200, and `attendedCount` goes up by 1 |
| The same check-in again | 400, already checked in |

### Screenshots

The bus and the login in these local screenshots come from test data. Replace the pictures after the team's services are online.

**SSG: about page**

![About page](screenshots/1-about-ssg.png)

**ISR: event page with the buses**

![Event page](screenshots/2-event-isr.png)

**CSR and short polling: live page**

![Live page](screenshots/3-live-csr.png)

**SSR: my tickets**

![My tickets](screenshots/4-my-tickets-ssr.png)
