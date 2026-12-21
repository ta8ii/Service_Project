# Student 5: Study groups and chat

Real-time method: **WebSockets (chat)**

> Status: deployed online. The chat has not been tested on the deployed site yet, and screenshots are still to be added. Example JSON in this file shows the shape of the answers. It is not a recorded test result.

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `services/group-service`, `services/message-service` |
| Next.js pages | `/chat/about` (SSG), `/chat/groups/[id]` (ISR), `/chat/my-groups` (SSR), `/chat/room/[id]` (CSR) |
| Real-time method | WebSockets (Socket.IO): group chat |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor (section 7) |
| Link with a teammate | group-service calls enrollment-service (Student 1) |
| In the admin dashboard | No tab: chat messages are private to the group members |

**What I show in the discussion:** two enrolled students chat in the same room from two browsers.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
| --- | --- | --- | --- |
| group-service | 5009 | `campus_groups` | Keeps one study group per course. A student joins the group of a course only if enrollment-service says they are enrolled. |
| message-service | 5010 | `campus_messages` | Saves the chat messages of a group, returns the last 50, and runs the live chat with Socket.IO. |

They are separate because each one has its own job and its own data. message-service never opens the groups database. It asks group-service over HTTP if a user is a member.

## 2. Architecture diagram

```mermaid
flowchart LR
  Browser --> Frontend["Next.js frontend (Vercel)"]
  Frontend --> Gateway["API Gateway :4000"]
  Gateway -->|"/api/groups"| GS["group-service :5009"]
  Gateway -->|"/api/messages and /chat-socket (WebSocket)"| MS["message-service :5010"]
  GS --> GDB[("campus_groups")]
  MS --> MDB[("campus_messages")]
  GS -->|"GET /enrollments/check"| ES["enrollment-service :5002 (Student 1)"]
  MS -->|"GET /groups/:id/is-member/:userId"| GS
```

Through the gateway, every HTTP path below starts with `/api`. For example, `/groups` becomes `/api/groups`. The WebSocket path `/chat-socket` has no `/api` and is sent unchanged.

## 3. API endpoints

### group-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/groups/join` | Logged in | Join the group of a course (must be enrolled). The group is created if it does not exist. |
| GET | `/groups` | Public | All groups, without member ids |
| GET | `/groups/me` | Logged in | The groups I am a member of |
| GET | `/groups/:id` | Public | One group, without member ids |
| GET | `/groups/:id/is-member/:userId` | Logged in | Is this user a member? Used by message-service |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `POST /groups/join` | `{ "courseId": "6b24...d96c", "courseTitle": "Web Development" }` | `201` `{ "_id": "6b25...a1f0", "courseId": "6b24...d96c", "courseTitle": "Web Development", "members": ["<userId>"], "createdAt": "...", "updatedAt": "..." }`, or `403` `{ "message": "You are not enrolled in this course" }` |
| `GET /groups` | no body | `200` `[{ "id": "6b25...a1f0", "courseTitle": "Web Development", "membersCount": 2 }]` |
| `GET /groups/me` | no body | `200` a list of full group documents (like the join answer) |
| `GET /groups/:id` | no body | `200` `{ "id": "6b25...a1f0", "courseId": "6b24...d96c", "courseTitle": "Web Development", "membersCount": 2 }` |
| `GET /groups/:id/is-member/:userId` | no body | `200` `{ "member": true }` |

### message-service (HTTP)

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/messages/:groupId` | Logged in, group members only | The last 50 messages, oldest first |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `GET /messages/:groupId` | no body | `200` `[{ "_id": "6b26...c3d1", "groupId": "6b25...a1f0", "userId": "<userId>", "userName": "Sara", "text": "Hello!", "createdAt": "..." }]`, or `403` `{ "message": "You are not a member of this group" }` |

The WebSocket events of message-service are in section 5.

### Errors

| Status | When |
| --- | --- |
| 400 | An id in the URL is not a valid MongoDB id, or the body does not match the DTO |
| 401 | No token, or the token is invalid or expired |
| 403 | Not enrolled in the course (`POST /groups/join`), or not a member (`GET /messages/:groupId`) |
| 404 | `GET /groups/:id` with an id that has no group |
| 502 | The other service (enrollment-service or group-service) does not answer |

## 4. Database schemas

### `groups` collection (database `campus_groups`)

| Field | Type | Rules |
| --- | --- | --- |
| `courseId` | string | required, **unique** (exactly one group per course) |
| `courseTitle` | string | required |
| `members` | string[] | user ids, default `[]` |
| `createdAt`, `updatedAt` | date | added by `timestamps` |

### `messages` collection (database `campus_messages`)

| Field | Type | Rules |
| --- | --- | --- |
| `groupId` | string | required, indexed |
| `userId` | string | required, from the verified token |
| `userName` | string | required, from the verified token |
| `text` | string | required, at most 500 characters |
| `createdAt`, `updatedAt` | date | added by `timestamps` |

## 5. Real-time feature: WebSockets

**Method:** WebSockets, with Socket.IO. The server is `src/chat/chat.gateway.ts` in message-service, and the browser uses `socket.io-client`.

**Why:** a chat needs two-way, instant messages in both directions. With one open connection, the server can push a message to everyone in the group the moment it is saved. The browser does not have to send many requests asking "is there anything new?".

**Connection:** the browser connects to the gateway with `io(API_URL, { path: "/chat-socket", auth: { token } })`. The gateway proxies the WebSocket to message-service (`SOCKET_ROUTES` in `gateway/src/routes.ts`). The server checks the token (HS256, shared `JWT_SECRET`) and disconnects the socket if it is missing or invalid.

**Event flow:**

```mermaid
sequenceDiagram
  participant B as Browser
  participant M as message-service
  participant G as group-service
  B->>M: connect (auth.token)
  B->>M: joinGroup { groupId }
  M->>G: GET /groups/:groupId/is-member/:userId
  G-->>M: { member: true }
  M-->>B: joined { groupId }
  B->>M: sendMessage { groupId, text }
  M->>M: save the message in campus_messages
  M-->>B: newMessage { id, groupId, userId, userName, text, createdAt } (to every socket in the room)
```

| Direction | Event | Data | Meaning |
| --- | --- | --- | --- |
| Client → server | `joinGroup` | `{ groupId }` | Join the room of a group (members only) |
| Client → server | `sendMessage` | `{ groupId, text }` | Send a message (1 to 500 characters). The socket must have joined the room. |
| Client → server | `leaveGroup` | `{ groupId }` | Leave the room |
| Server → client | `joined` | `{ groupId }` | The join worked |
| Server → client | `error` | `{ message }` | The join was refused (not a member), or group-service did not answer |
| Server → client | `exception` | `{ status, message }` | A `sendMessage` was not valid (for example, text too long, or the room was not joined) |
| Server → room | `newMessage` | `{ id, groupId, userId, userName, text, createdAt }` | A new saved message, sent to every socket in the room |

The author (`userId`, `userName`) of a message always comes from the verified token, never from the client.

**How to test (pending, not done yet):** two users enrolled in the same course log in on two browsers (or one normal and one private window), open the same room at `/chat/room/<groupId>`, and send messages. Each message must appear in both browsers at once, and a refresh must show the history again.

## 6. Next.js pages

| Page | File | Method | Reason |
| --- | --- | --- | --- |
| `/chat/about` | `pages/chat/about.tsx` | **SSG**: `getStaticProps` without `revalidate` | The explanation of study groups is fixed text, so one HTML file made at build time is enough |
| `/chat/groups/:id` | `pages/chat/groups/[id].tsx` | **ISR**: `getStaticPaths` (`fallback: "blocking"`) + `getStaticProps` with `revalidate: 60` | The course title and members count change sometimes. The page is fast, and refreshed at most once a minute |
| `/chat/my-groups` | `pages/chat/my-groups.tsx` | **SSR**: `getServerSideProps` | The page is private and different for each student. The server reads the `token` cookie, and sends visitors without a login to `/login` |
| `/chat/room/:id` | `pages/chat/room/[id].tsx` | **CSR**: `useEffect` | Messages arrive all the time, so the browser loads the history and keeps a live connection |

If the API is down during `npm run build`, the SSG and ISR pages do not crash: the list of paths is empty, or the page shows a "could not load" message and retries.

Proof: `npm run build` prints each page with its type (`●` SSG or ISR, `ƒ` SSR, `○` CSR).

## 7. NestJS components

Paths start from `services/group-service/src/` and `services/message-service/src/`.

| Component | group-service | message-service | Used for |
| --- | --- | --- | --- |
| Module | `app.module.ts`, `groups/groups.module.ts` | `app.module.ts`, `messages/messages.module.ts`, `chat/chat.module.ts` | Groups the parts of the app |
| Controller | `groups/groups.controller.ts` | `messages/messages.controller.ts` | Connects URLs to methods |
| Service | `groups/groups.service.ts` | `messages/messages.service.ts` | Business logic, database and HTTP calls |
| Schema | `groups/schemas/groups.schema.ts` | `messages/schemas/messages.schema.ts` | Shape of the documents |
| DTO | `groups/dto/join-group.dto.ts` | `messages/dto/send-message.dto.ts` | Rules for the request data |
| WebSocket gateway | not used | `chat/chat.gateway.ts` | The live chat (`@WebSocketGateway`, `@SubscribeMessage`) |
| Pipe (custom) | `common/pipes/parse-object-id.pipe.ts` | same path | 400 if `:id` is not a MongoDB id |
| Pipe (built-in) | `ValidationPipe` in `main.ts` | `main.ts` (HTTP) and `@UsePipes` in `chat/chat.gateway.ts` (`sendMessage`) | Checks the data against the DTO |
| Interceptor | `common/interceptors/logging.interceptor.ts` | same path | Prints the method, URL and time of HTTP requests |
| Guard | `common/guards/jwt-auth.guard.ts` | same path | Is the user logged in? (HTTP) |
| Guard | `common/guards/roles.guard.ts` | same path | Is the user's role allowed? Included for the contract. No chat route uses it. |
| Decorator | `common/decorators/roles.decorator.ts` | same path | `@Roles(...)`. Included for the contract. No chat route uses it. |

The WebSocket gateway does not use `JwtAuthGuard`. It verifies the token itself in `handleConnection`, with the same rules (HS256, `JWT_SECRET`).

## 8. Integration with a teammate's service

**group-service → enrollment-service (Student 1).** `POST /groups/join` calls `GET {ENROLLMENT_SERVICE_URL}/enrollments/check?courseId=<id>&userId=<sub>` with axios, and forwards the `Authorization` header. If the answer is not `{ "enrolled": true }`, group-service answers 403 "You are not enrolled in this course". If enrollment-service does not answer, it answers 502. The code is `isEnrolled()` in `groups.service.ts`.

**Student 1 calls my service.** Right after a student enrolls, enrollment-service calls `POST /groups/join` with `{ courseId, courseTitle }` and the student's `Authorization` header. This is how the student joins the course group automatically.

**Between my own services.** message-service calls `GET {GROUP_SERVICE_URL}/groups/:groupId/is-member/:userId` and forwards the `Authorization` header, both for `GET /messages/:groupId` and for the `joinGroup` event. The code is `isMember()` in `messages.service.ts`.

**Status:** the code on both sides is in the repository. Student 1's enrollment-service provides `GET /enrollments/check` (it returns `{ "enrolled": true | false }`) and calls `POST /groups/join` with `{ courseId, courseTitle }` after a student enrolls, which matches group-service. The code was read and matches, but the call between the services has **not been tested at runtime yet**.

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| group-service, message-service, inside the Railway service `social` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/chat/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

Environment variable names:
- group-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `ENROLLMENT_SERVICE_URL`
- message-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `GROUP_SERVICE_URL`
- gateway: `GROUP_SERVICE_URL`, `MESSAGE_SERVICE_URL` (already in `gateway/.env.example`)
- frontend: `NEXT_PUBLIC_GATEWAY_URL`, `GATEWAY_URL`

## 10. How to run and test locally

You need Node.js 20.19 or newer, and a MongoDB database (Atlas or local).

1. In `services/group-service`, copy `.env.example` to `.env` and fill in the values. Then run `npm install` and `npm run start:dev`.
2. Do the same in `services/message-service`.
3. Start the gateway, auth-service and enrollment-service (with their own `.env`).
4. In `frontend`, copy `.env.example` to `.env.local`. Then run `npm install` and `npm run dev`, and open http://localhost:3000/chat/about.

`npm run dev` rebuilds every page on each visit. To see the real SSG and ISR behaviour, use `npm run build` and then `npm start`.

Tests in Postman (through the gateway, `http://localhost:4000`). **All pending, none run yet.**

| Test | Expected result |
| --- | --- |
| `GET /api/groups` | 200, a list (empty at first) |
| `GET /api/groups/abc` | 400, not a valid id |
| `POST /api/groups/join` without a login | 401 |
| `POST /api/groups/join` for a course the student is not enrolled in | 403 |
| `POST /api/groups/join` for an enrolled course | 201, the group with the student in `members` |
| The same request again | 201, and the student is still in `members` only once |
| `GET /api/groups/me` | 200, the joined group |
| `GET /api/groups/:id/is-member/:userId` | 200, `{ "member": true }` for a member |
| `GET /api/messages/:groupId` as a non-member | 403 |
| `GET /api/messages/:groupId` as a member | 200, the last 50 messages, oldest first |
| Chat in two browsers (section 5) | Each message appears in both browsers at once |
| `sendMessage` with 501 characters | An `exception` event, and nothing is saved |

### Screenshots

**Pending.** The pictures will be added to `docs/screenshots/` after the real browser test:

- SSG: `/chat/about`
- ISR: `/chat/groups/:id`
- SSR: `/chat/my-groups`
- CSR and WebSockets: `/chat/room/:id` with two users chatting
