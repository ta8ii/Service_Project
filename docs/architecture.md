# Campus Hub architecture

<!-- The whole-system diagram is made by Student 5, and the frontend shell section by Student 3.
     This file only has Student 2's gateway section for now. When merging, keep every section. -->

## API Gateway (Student 2)

The gateway (`gateway/`, port 4000) is the only URL the frontend calls. It does not check the JWT: it forwards the `Authorization` header and each service checks the token itself.

**Rule:** `{GATEWAY}/api/<x>/...` is forwarded to `{X_SERVICE_URL}/<x>/...`. The `/api` part is removed.
Example: `GET http://localhost:4000/api/courses/123` → `GET http://localhost:5001/courses/123`.

The route table is in one place: `gateway/src/routes.ts`.

| Prefix | Forwarded to (env variable) | Service | Owner |
| --- | --- | --- | --- |
| `/api/auth` | `AUTH_SERVICE_URL` | auth-service :4001 | Student 1 |
| `/api/courses` | `COURSE_SERVICE_URL` | course-service :5001 | Student 1 |
| `/api/enrollments` | `ENROLLMENT_SERVICE_URL` | enrollment-service :5002 | Student 1 |
| `/api/menu` | `MENU_SERVICE_URL` | menu-service :5003 | Student 2 |
| `/api/orders` | `ORDER_SERVICE_URL` | order-service :5004 | Student 2 |
| `/api/webhooks` | `ORDER_SERVICE_URL` | order-service :5004 | Student 2 |
| `/api/fake-payment` | `ORDER_SERVICE_URL` | order-service :5004 | Student 2 |
| `/api/books` | `BOOK_SERVICE_URL` | book-service :5005 | Student 3 |
| `/api/borrowings` | `BORROWING_SERVICE_URL` | borrowing-service :5006 | Student 3 |
| `/api/events` | `EVENT_SERVICE_URL` | event-service :5007 | Student 4 |
| `/api/tickets` | `TICKET_SERVICE_URL` | ticket-service :5008 | Student 4 |
| `/api/groups` | `GROUP_SERVICE_URL` | group-service :5009 | Student 5 |
| `/api/messages` | `MESSAGE_SERVICE_URL` | message-service :5010 | Student 5 |
| `/api/routes` | `ROUTE_SERVICE_URL` | route-service :5011 | Student 6 |
| `/api/trips` | `TRIP_SERVICE_URL` | trip-service :5012 | Student 6 |

WebSockets (Socket.IO) are not under `/api`, and their path is sent unchanged:

| Path | Forwarded to | Owner |
| --- | --- | --- |
| `/chat-socket` | `MESSAGE_SERVICE_URL` | Student 5 |
| `/tracking-socket` | `TRIP_SERVICE_URL` | Student 6 |

Other details:
- **SSE** (Student 1's `/api/courses/:id/seats/stream`) is streamed: the gateway has no compression and no buffering.
- `GET /health` returns `{ status: 'ok', services: [...prefixes] }`.
- If a service is down, the gateway answers `502` with a JSON message. If an `_SERVICE_URL` is missing, only that route is disabled and a warning is printed at startup.
