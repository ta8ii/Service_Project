# Student 2: Cafeteria and API Gateway

Name: Yosry (User 2) | Real-time method: **Webhooks** | Shared tasks: **API Gateway**, **admin dashboard**, **online deployment**

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `gateway`, `services/menu-service`, `services/order-service`, `frontend/pages/admin`, `deploy`, `Dockerfile` |
| Next.js pages | `/cafeteria/about` (SSG), `/cafeteria/menu/[id]` (ISR), `/cafeteria/orders` (SSR), `/cafeteria/checkout` (CSR), `/admin` (SSR) |
| Real-time method | Webhooks: the payment result |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor, custom decorator (section 7) |
| Link with a teammate | order-service calls event-service (Student 4) |
| In the admin dashboard | The whole dashboard is mine (section 11) |

**What I show in the discussion:** pay an order, watch it become paid, then show the webhook and the other live tabs in the admin dashboard.

## 1. Overview of my microservices

| Service | Port | Database | Purpose |
| --- | --- | --- | --- |
| menu-service | 5003 | `campus_menu` | Stores the cafeteria menu: name, price in EGP, category, and whether the item is available now. |
| order-service | 5004 | `campus_orders` | Students make orders and pay. It also holds the fake payment company and receives its webhook. |
| gateway | 4000 | none | The one URL the frontend calls. It forwards `/api/...` to the right service (shared task). |

menu-service and order-service are separate because each one has its own job and its own data. order-service never opens the menu database. It asks menu-service over HTTP for the real price of each item.

## 2. Architecture diagram

```mermaid
flowchart LR
  Browser --> Frontend["Next.js frontend (Vercel)"]
  Frontend --> Gateway["API Gateway :4000"]
  Browser --> Gateway
  Gateway -->|/menu| MS["menu-service :5003"]
  Gateway -->|"/orders, /webhooks, /fake-payment"| OS["order-service :5004"]
  MS --> MDB[("campus_menu")]
  OS --> ODB[("campus_orders")]
  OS -->|"GET /menu/:id (real price)"| MS
  OS -->|"GET /events/:id"| ES["event-service :5007 (Student 4)"]
  PAY["Fake payment provider"] -->|"POST /webhooks/payment + x-webhook-secret"| OS
  OS -->|"POST /fake-payment/charge"| PAY
```

The fake payment provider is a module inside order-service (`fake-payment/`), so the project needs no account at a real payment company. It talks to order-service only over HTTP, like an external company would.

Through the gateway, every path below starts with `/api`. For example, `/menu` becomes `/api/menu`.

## 3. API endpoints

### menu-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/menu` | Public | The items that are available now |
| GET | `/menu/:id` | Public | One item (also used by order-service) |
| POST | `/menu` | Admin | Add an item |
| PATCH | `/menu/:id` | Admin | Change an item, or hide it with `available: false` |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `GET /menu` | no body | `200` `[{ "_id": "6b25...a1", "name": "Coffee", "price": 30, "category": "drink", "available": true, ... }]` |
| `GET /menu/:id` | no body | `200` `{ "_id": "6b25...a1", "name": "Koshary", "price": 45, "category": "meal", "available": true, "createdAt": "...", "updatedAt": "..." }` |
| `POST /menu` | `{ "name": "Juice", "price": 25, "category": "drink" }` | `201` the new item, with `"available": true` |
| `PATCH /menu/:id` | `{ "available": false }` or `{ "price": 50 }` | `200` the item after the change |

### order-service

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/orders` | Admin | All students' orders (admin dashboard) |
| GET | `/webhooks` | Admin | Every webhook received (admin dashboard) |
| POST | `/orders` | Logged in | Make an order. Status starts as `pending` |
| GET | `/orders/me` | Logged in | My orders, newest first |
| GET | `/orders/:id` | Owner | One of my orders |
| POST | `/orders/:id/pay` | Owner | Send the order to the payment company |
| POST | `/fake-payment/charge` | Public | The fake payment company: answers 202, the result comes 3 s later |
| POST | `/webhooks/payment` | Secret header | **Real-time endpoint**: the payment company tells us the result |

| Endpoint | Request example | Response example |
| --- | --- | --- |
| `POST /orders` | `{ "items": [{ "menuItemId": "6b25...a1", "qty": 2 }, { "menuItemId": "6b25...b2", "qty": 1 }], "eventId": "6b24...d96c" }` | `201` `{ "_id": "6b26...07", "userId": "2222...2222", "items": [{ "menuItemId": "6b25...a1", "name": "Koshary", "price": 45, "qty": 2 }, { "menuItemId": "6b25...b2", "name": "Chicken Shawarma", "price": 70, "qty": 1 }], "total": 160, "eventId": "6b24...d96c", "eventTitle": "Tech Talk: AI on Campus", "paymentStatus": "pending", ... }` |
| `GET /orders/me` | no body | `200` a list of orders like the one above |
| `GET /orders/:id` | no body | `200` one order, or `403` if it is not yours |
| `POST /orders/:id/pay` | no body | `200` `{ "message": "Payment started" }` |
| `POST /fake-payment/charge` | `{ "orderId": "6b26...07", "amount": 160, "callbackUrl": "http://localhost:5004/webhooks/payment" }` | `202` `{ "message": "Charge accepted, the result will be sent to the callbackUrl" }` |
| `POST /webhooks/payment` | header `x-webhook-secret: <WEBHOOK_SECRET>`, body `{ "orderId": "6b26...07", "status": "paid", "paymentRef": "PAY-35A857" }` | `200` `{ "received": true }`, or `401` without the right secret |

### gateway

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | `200` `{ "status": "ok", "services": ["/api/auth", "/api/courses", ...] }` |
| any | `/api/<x>/...` | Forwarded to `<X>_SERVICE_URL/<x>/...` (see [architecture.md](architecture.md)) |
| WebSocket | `/chat-socket`, `/tracking-socket` | Forwarded to message-service and trip-service |

### Errors

| Code | When |
| --- | --- |
| 400 | Wrong body or id, an item that does not exist or is hidden, an event that does not exist, or paying an order that is already paid |
| 401 | No token or a wrong token. For the webhook: a missing or wrong `x-webhook-secret` |
| 403 | A student calls an admin route, or opens someone else's order |
| 404 | The order or the menu item does not exist |
| 502 | menu-service, event-service or the payment company did not answer. From the gateway: the service is down |

## 4. Database schemas

### `menuitems` collection (database `campus_menu`)

| Field | Type | Rules |
| --- | --- | --- |
| `name` | String | required |
| `price` | Number | required, at least 0, in EGP |
| `category` | String | required, one of `meal`, `drink`, `snack` |
| `available` | Boolean | default true |
| `createdAt`, `updatedAt` | Date | added automatically |

### `orders` collection (database `campus_orders`)

| Field | Type | Rules |
| --- | --- | --- |
| `userId` | String | required, taken from the login token |
| `items` | Array of `{ menuItemId, name, price, qty }` | required. `name` and `price` are copied from menu-service |
| `total` | Number | required, computed by the server |
| `eventId`, `eventTitle` | String | optional, from Student 4's event-service |
| `paymentStatus` | String | `pending`, `paid` or `failed`, default `pending` |
| `paymentRef` | String | optional, for example `PAY-35A857` |
| `createdAt`, `updatedAt` | Date | added automatically |

### `webhookevents` collection (database `campus_orders`)

| Field | Type | Rules |
| --- | --- | --- |
| `orderId` | String | required |
| `status` | String | required, `paid` or `failed` |
| `paymentRef` | String | required |
| `receivedAt` | Date | default now |

Every webhook is saved here, even a duplicate, so we can show exactly what the payment company sent and when.

## 5. Real-time feature: Webhooks

**What it does.** After "Pay", the order changes from `pending` to `paid` (or `failed`) by itself, about 3 seconds later.

**Method.** A webhook is an HTTP request that **another company's server** sends to **our server** when something happens. We give the payment company a URL (`callbackUrl`). When the payment is finished, it calls that URL with the result.

**Why I chose it.**
- Payment companies work asynchronously. A payment can take seconds or minutes, so they answer "accepted" at once and send the result later.
- We do not need to ask the payment company again and again ("is it done yet?"), and no connection stays open.
- This is how real payment companies (Paymob, Stripe, PayPal) work.

**Security.** The webhook URL is public, so anyone could call it and mark an order as paid. `WebhookSecretGuard` only accepts requests whose `x-webhook-secret` header equals `WEBHOOK_SECRET`, which only we and the payment company know.

**Duplicates.** Payment companies may send the same webhook twice. The order is updated only if it is not paid yet, in one database step (`findOneAndUpdate` with `paymentStatus: { $ne: 'paid' }`). A paid order stays paid.

**Event flow.**

```mermaid
sequenceDiagram
  participant B as Browser (checkout page)
  participant O as order-service
  participant P as Fake payment provider
  B->>O: POST /orders/:id/pay
  O->>P: POST /fake-payment/charge { orderId, amount, callbackUrl }
  P-->>O: 202 Accepted
  O-->>B: { message: "Payment started" }
  Note over P: waits 3 seconds
  P->>O: POST /webhooks/payment + x-webhook-secret
  O->>O: save webhookevent, update order to paid
  O-->>P: 200 { received: true }
  loop every 2 seconds until not pending
    B->>O: GET /orders/:id
  end
```

The browser cannot receive a webhook itself, so the checkout page asks for its order every 2 seconds and stops as soon as the status is no longer `pending`.

A total up to 500 EGP is `paid`. More than 500 EGP is `failed`, so both results can be shown. A failed order can be paid again.

**How to test it.**
1. In Postman, log in and `POST /api/orders` with one or two items. The status is `pending`.
2. `POST /api/orders/<id>/pay`. The answer is `Payment started`.
3. Wait 3 seconds and `GET /api/orders/<id>`. The status is `paid` and there is a `paymentRef`. The order-service console prints `Order ... is now paid`.
4. Send a webhook yourself: `POST /api/webhooks/payment` with the body from section 3.
   - without the `x-webhook-secret` header: `401`
   - with the right header: `200 { "received": true }`
5. In the browser: open `/cafeteria/checkout`, add items, press "Place order" and "Pay", and watch the badge change from pending to paid.

## 6. Next.js pages

| Page | File | Method | Reason |
| --- | --- | --- | --- |
| `/cafeteria/about` | `pages/cafeteria/about.tsx` | **SSG**: `getStaticProps` without `revalidate` | Opening hours and categories rarely change, so one HTML file made at build time is enough |
| `/cafeteria/menu/:id` | `pages/cafeteria/menu/[id].tsx` | **ISR**: `getStaticPaths` + `getStaticProps` with `revalidate: 60` | The admin may change a price. The page is fast, and refreshed at most once a minute |
| `/cafeteria/orders` | `pages/cafeteria/orders.tsx` | **SSR**: `getServerSideProps` | The page is private and different for each student. The server reads the `token` cookie, and sends visitors without a login to `/login` |
| `/cafeteria/checkout` | `pages/cafeteria/checkout.tsx` | **CSR**: `useEffect` | The cart changes with every click, and the payment status is checked every 2 seconds in the browser |

All 4 pages use the shared `lib/api.ts` and `lib/auth.ts` made by Student 3, and one style file, `pages/cafeteria/cafeteria.module.css`.

## 7. NestJS components

Paths start from `services/menu-service/src/`, `services/order-service/src/` and `gateway/src/`.

| Component | menu-service | order-service | Used for |
| --- | --- | --- | --- |
| Module | `app.module.ts`, `menu/menu.module.ts` | `app.module.ts`, `orders/orders.module.ts`, `webhooks/webhooks.module.ts`, `fake-payment/fake-payment.module.ts` | Groups the parts of the app |
| Controller | `menu/menu.controller.ts` | `orders/orders.controller.ts`, `webhooks/webhooks.controller.ts`, `fake-payment/fake-payment.controller.ts` | Connects URLs to methods |
| Service | `menu/menu.service.ts` | `orders/orders.service.ts`, `webhooks/webhooks.service.ts`, `fake-payment/fake-payment.service.ts` | Business logic, database and HTTP calls |
| Schema | `menu/schemas/menu.schema.ts` | `orders/schemas/orders.schema.ts`, `webhooks/schemas/webhooks.schema.ts` | Shape of the documents |
| DTO | `menu/dto/create-menu.dto.ts`, `menu/dto/update-menu.dto.ts` | `orders/dto/create-orders.dto.ts`, `webhooks/dto/create-webhooks.dto.ts`, `fake-payment/dto/create-fake-payment.dto.ts` | Rules for the request body |
| Pipe (custom) | `common/pipes/parse-object-id.pipe.ts` | same path | 400 if `:id` is not a MongoDB id |
| Pipe (built-in) | `ValidationPipe` in `main.ts` | same path | Checks the body against the DTO |
| Interceptor | `common/interceptors/logging.interceptor.ts` | same path | Prints the method, URL and time |
| Guard | `common/guards/jwt-auth.guard.ts` | same path | Is the user logged in? |
| Guard | `common/guards/roles.guard.ts` | same path | Is the user an admin? |
| Guard (custom) | | `common/guards/webhook-secret.guard.ts` | Is the webhook really from the payment company? |
| Decorator | `common/decorators/roles.decorator.ts` | same path | `@Roles('admin')` |

The gateway: `main.ts` (proxies and WebSocket `upgrade`), `routes.ts` (the route table), `proxies.ts` (http-proxy-middleware v3), `health.controller.ts` (`GET /health`), `common/logging.middleware.ts` (request log). The log is a middleware and not an interceptor, because proxied requests never reach a Nest controller.

## 8. Integration with a teammate's service

**order-service → event-service (Student 4).** When an order has an `eventId`, `POST /orders` calls `GET {EVENT_SERVICE_URL}/events/:eventId` with axios and copies the event title into the order. If the event does not exist, it answers 400 "Event not found". If event-service does not answer, it answers 502. The code is `getEvent()` in `orders.service.ts`. The checkout page fills its event list from `GET /api/events`.

**Between my own services.** For every line of the order, order-service calls `GET {MENU_SERVICE_URL}/menu/:id` and uses **that** name and price. A price sent by the browser is removed by `ValidationPipe` (`whitelist: true`) and never used. Hidden items (`available: false`) cannot be ordered.

Both calls forward the user's `Authorization` header, as the team contract says.

**The gateway (shared task).** Every teammate's frontend page calls the gateway, which forwards to their service.

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| menu-service and API Gateway in `core`, order-service in `shop` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/cafeteria/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

Environment variable names:
- menu-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`
- order-service: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `MENU_SERVICE_URL`, `EVENT_SERVICE_URL`, `WEBHOOK_SECRET`, `PUBLIC_URL`
- gateway: `PORT`, `AUTH_SERVICE_URL`, `COURSE_SERVICE_URL`, `ENROLLMENT_SERVICE_URL`, `MENU_SERVICE_URL`, `ORDER_SERVICE_URL`, `BOOK_SERVICE_URL`, `BORROWING_SERVICE_URL`, `EVENT_SERVICE_URL`, `TICKET_SERVICE_URL`, `GROUP_SERVICE_URL`, `MESSAGE_SERVICE_URL`, `ROUTE_SERVICE_URL`, `TRIP_SERVICE_URL`

## 10. How to run and test locally

You need Node.js 20.19 or newer, and a MongoDB database (Atlas or local).

1. In `services/menu-service`, copy `.env.example` to `.env` and fill in the values. Then run `npm install` and `npm run start:dev`. On the first start it adds the 6 demo items.
2. Do the same in `services/order-service`. Use the same `JWT_SECRET` as every other service.
3. Do the same in `gateway`.
4. Start auth-service and event-service (Student 4), to log in and to test orders with an event.
5. In `frontend`, copy `.env.example` to `.env.local`. Then run `npm install` and `npm run dev`, and open http://localhost:3000/cafeteria/about.

Tests in Postman (through the gateway, `http://localhost:4000`):

| Test | Expected result |
| --- | --- |
| `GET /health` | 200, with the list of route prefixes |
| `GET /api/menu` | 200, with the 6 demo items |
| `GET /api/menu/abc` | 400, not a valid id |
| `POST /api/menu` as a student | 403 |
| `POST /api/orders` without a login | 401 |
| `POST /api/orders` with an `eventId` that does not exist | 400, Event not found |
| `POST /api/orders` as a student | 201, `paymentStatus: "pending"`, total computed by the server |
| `GET /api/orders/<id>` as another student | 403 |
| `POST /api/orders/<id>/pay`, then wait 3 s | the order is `paid`, with a `paymentRef` |
| `POST /api/webhooks/payment` without the secret | 401 |
| The same webhook again for a paid order | 200, and the order stays paid |
| An order over 500 EGP, then pay | `failed` after 3 s |

### Screenshots

_Add: about (SSG), menu item (ISR), my orders (SSR), checkout before and after payment (CSR + webhook), and the admin dashboard._

## 11. Admin dashboard

**Page:** `/admin`, file `pages/admin/index.tsx`. **SSR:** the server reads the `token` cookie and checks the role before it loads any data. A visitor goes to `/login`, a student goes to `/`. An admin sees only the dashboard.

**Online:** https://service-project-eight.vercel.app/login?next=/admin. The email is `admin@campus.edu`. The password is the `ADMIN_PASSWORD` variable of the Railway service `core` (if it is not set, the default in the auth-service code is used). The password is not written in this file.

| Tab | What it shows | Data from | How it stays up to date |
| --- | --- | --- | --- |
| Orders | Every order and its payment status | `GET /api/orders` | Polled every 3 seconds |
| Webhooks | Who paid (name, student ID), what they bought, amount, reference | `GET /api/webhooks` joined with orders and users | Polled every 3 seconds |
| Seats | Live course seats and the messages received | `GET /api/courses/:id/seats/stream` | **SSE**, at most 4 courses at a time (a browser limits open connections) |
| Tickets | All tickets, with Check in | `GET /api/tickets`, `PATCH /api/tickets/:id/checkin` | On page load |
| Library | All borrowings | `GET /api/borrowings` | On page load |
| Enrollments | All enrollments | `GET /api/enrollments` | On page load |
| Buses | All trips, Add a trip on every route, Start bus, live position and messages | `/api/trips`, `/tracking-socket` | **WebSocket** (and the list is polled every 3 seconds) |
| Users | All accounts | `GET /api/auth/users` | On page load |

Every list endpoint is protected by `JwtAuthGuard` and `RolesGuard` with `@Roles('admin')`, so a student token gets 403.

**Demo order.**
1. Admin window on **Webhooks**. In a student window, pay an order. The new row appears.
2. Admin on **Seats**. The student enrolls in a watched course. A new SSE message appears.
3. Admin on **Buses**. Press **Add a trip on every route** if no trip is `scheduled`. The student books a seat and opens **Track bus**. Press **Start bus**.
