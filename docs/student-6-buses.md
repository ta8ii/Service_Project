# Student 6 — Campus Transportation

Name: Janna Emad (Student 6) | Real-time method: **WebSockets (Socket.IO)**

## What I am responsible for

| Area | Mine |
| --- | --- |
| Code folders | `services/route-service`, `services/trip-service` |
| Next.js pages | `/buses/about` (SSG), `/buses/routes/[id]` (ISR), `/buses/my-trips` (SSR), `/buses/track/[id]` (CSR) |
| Real-time method | WebSockets (Socket.IO): live bus location |
| NestJS building blocks | Modules, controllers, services, schemas, DTOs, pipes, guards, interceptor (section 7) |
| Link with a teammate | trip-service calls route-service and event-service (Student 4) |
| In the admin dashboard | Buses tab: add trips, start a bus, and see the WebSocket messages |

**What I show in the discussion:** a student books a seat and opens Track bus, the admin presses Start bus, and the bus moves on both screens.

## 1. Overview of my microservices

The transportation feature of Campus Hub allows students to view bus routes, book trips and follow a bus in real time. Administrators can create routes and trips and start the bus simulation.

| Service | Port | Database | Responsibility |
|---|---:|---|---|
| Route Service | 5011 | campus_routes | Stores bus routes and ordered stops. |
| Trip Service | 5012 | campus_trips | Manages trips, bookings and live bus tracking. |

Both services use NestJS, TypeScript, Mongoose and MongoDB. The Route Service seeds two routes with four stops each when its collection is empty.

## 2. Architecture diagram

```mermaid
flowchart TD
    F[Next.js frontend] --> G[API Gateway]
    G --> R[Route Service]
    G --> T[Trip Service]
    R --> RD[(campus_routes)]
    T --> TD[(campus_trips)]
    T -->|Fetch route| R
    T -->|Fetch event| E[Event Service - Student 4]
    T -->|Socket.IO updates| G
    G -->|busLocation| F
```

The frontend sends requests through the gateway. Each service owns its database. The Trip Service communicates directly with the Route and Event services using HTTP.

## 3. API endpoints

The paths below are service paths. Add `/api` before each path when calling through the gateway at `http://localhost:4000`. Protected requests require `Authorization: Bearer <token>`. Admin endpoints require an admin token.

### Route Service

| Method | Path | Access | Purpose | Request example | Response example (abbreviated) |
|---|---|---|---|---|---|
| GET | `/routes` | Public | List routes | No body | `[ {"_id":"507f1f77bcf86cd799439011","name":"Line 1 - Nasr City"} ]` |
| GET | `/routes/:id` | Public | Get a route | Route ID in URL | `{"_id":"507f1f77bcf86cd799439011","name":"Line 1 - Nasr City","stops":[...]}` |
| POST | `/routes` | Admin | Create a route | Route JSON below | Created route object with `_id` |

Example POST `/api/routes` body:

```json
{
  "name": "Line 3 - Cairo",
  "stops": [
    { "name": "Ramses", "lat": 30.061, "lng": 31.246 },
    { "name": "University Campus", "lat": 30.027, "lng": 31.21 }
  ]
}
```

Invalid ObjectIds return 400, missing routes return 404, and duplicate route names return 409.

### Trip Service

| Method | Path | Access | Purpose | Request example | Response example (abbreviated) |
|---|---|---|---|---|---|
| GET | `/trips` | Public | List trips | Optional `?eventId=<id>` | `[{"routeName":"Line 1 - Nasr City","status":"scheduled"}]` |
| GET | `/trips/me` | Student/Admin | List my booked trips | Bearer token | `[{"routeName":"Line 1 - Nasr City","bookedBy":["userId"]}]` |
| GET | `/trips/:id` | Public | Get trip details | Trip ID in URL | `{"status":"scheduled","seats":20,"currentStopIndex":0}` |
| POST | `/trips` | Admin | Create trip | Trip JSON below | Created trip object with `_id`, route name and stops |
| POST | `/trips/:id/book` | Student/Admin | Book a seat | Bearer token; no body | Updated trip with user ID in `bookedBy` |
| POST | `/trips/:id/start` | Admin | Start simulation | Admin token; no body | Trip object with `status: moving` |

Example POST `/api/trips` body:

```json
{
  "routeId": "507f1f77bcf86cd799439011",
  "departureTime": "2027-01-15T08:00:00.000Z",
  "seats": 20
}
```

An optional `eventId` links the trip to an event. Replace example IDs with actual database IDs. A missing referenced route or event returns 400; unavailable integration services return 503. A full bus returns 409 with `Bus is full`. Booking uses an atomic update and `$addToSet` to prevent duplicate bookings and overbooking. New bookings are accepted only while a trip is scheduled.

## 4. Database schemas

### Routes collection

| Field | Type | Description |
|---|---|---|
| name | String | Required and unique |
| stops | Array of objects | At least two ordered stops |
| stops.name | String | Stop name |
| stops.lat | Number | Latitude |
| stops.lng | Number | Longitude |
| createdAt, updatedAt | Date | Automatic timestamps |

### Trips collection

| Field | Type | Description |
|---|---|---|
| routeId | String | Required route ID |
| routeName | String | Copied route name |
| stops | Array of objects | Copied route stops |
| eventId | String | Optional event ID |
| eventTitle | String | Optional copied event title |
| departureTime | Date | Required departure time |
| seats | Number | Required, minimum 1 |
| bookedBy | String array | User IDs; initially empty |
| status | String | scheduled, moving or finished; default scheduled |
| currentStopIndex | Number | Initially 0 |
| currentLocation | Object | Latitude and longitude; initially first stop |
| createdAt, updatedAt | Date | Automatic timestamps |

## 5. Real-time feature — WebSockets

Socket.IO uses the `/tracking-socket` path. WebSockets allow the server to push many small location updates to multiple watchers through one open connection instead of repeated HTTP polling. Unlike Student 5's two-way chat, bus tracking is a one-to-many broadcast. No login is needed to watch a trip.

Event flow:

1. The tracking page connects and emits `watchTrip` with the trip ID.
2. The Trip Service WebSocket gateway joins the socket to room `trip:<id>` and sends the current state immediately.
3. An admin calls POST `/api/trips/<id>/start`.
4. The Trip Service changes the status to `moving` and simulates movement between stops, with two intermediate updates and arrival approximately every three seconds.
5. The service saves the location and stop index in MongoDB and broadcasts `busLocation` to the trip room.
6. All connected tracking pages update. At the final stop, the status becomes `finished` and the final state is broadcast.

**Sequence diagram**

```mermaid
sequenceDiagram
    participant B as Browser
    participant G as API Gateway
    participant T as Trip Service
    participant D as MongoDB
    participant A as Admin (Postman)
    B->>G: Connect /tracking-socket
    G->>T: watchTrip(tripId)
    T->>D: Read trip
    T-->>B: busLocation via gateway
    A->>G: POST /api/trips/:id/start
    G->>T: Start trip
    loop Until final stop
        T->>D: Save location and status
        T-->>B: busLocation via gateway
    end
```

**Trade-off:** WebSockets avoid repeated polling but require a persistent connection and server-side connection management.

Example `busLocation` payload:

```json
{
  "tripId": "507f1f77bcf86cd799439012",
  "lat": 30.0561,
  "lng": 31.33,
  "currentStopIndex": 0,
  "nextStop": "Abbas El Akkad",
  "status": "moving"
}
```

Starting an already moving trip does not start another simulation. The location is simulated rather than obtained from GPS. Simulation timers run in memory and do not automatically resume after a server restart.

To demonstrate tracking, open `/buses/track/<id>` in two browsers and start the scheduled trip with the **Start bus** button in the admin dashboard (Buses tab), or from Postman with an admin token. Both pages should display the same changing location, progress and final status.

## 6. Next.js pages and rendering methods

| Page | File (inside frontend) | Method | Reason |
|---|---|---|---|
| `/buses/about` | `pages/buses/about.tsx` | SSG | Bus rules and route names are suitable for a static page. Uses getStaticProps without revalidation. |
| `/buses/routes/[id]` | `pages/buses/routes/[id].tsx` | ISR | Route details can be refreshed every 60 seconds. Uses getStaticPaths with blocking fallback and getStaticProps with revalidate: 60. |
| `/buses/my-trips` | `pages/buses/my-trips.tsx` | SSR | Bookings are specific to the logged-in student. getServerSideProps reads the token cookie and redirects unauthenticated users to login. |
| `/buses/track/[id]` | `pages/buses/track/[id].tsx` | CSR | Live location changes in the browser using useEffect and Socket.IO. The socket disconnects on unmount. |

The tracking page displays ordered stops, a bus icon, progress bar, next stop and latitude/longitude. No map library is required. Static data fetching handles unavailable APIs during the build.

## 7. NestJS components and files

Paths are relative to each service folder.

| Component | Route Service | Trip Service |
|---|---|---|
| Module | `src/routes/routes.module.ts` | `src/trips/trips.module.ts` |
| Controller | `src/routes/routes.controller.ts` | `src/trips/trips.controller.ts` |
| Service | `src/routes/routes.service.ts` | `src/trips/trips.service.ts` |
| Schema | `src/routes/schemas/route.schema.ts` | `src/trips/schemas/trip.schema.ts` |
| Create DTO | `src/routes/dto/create-route.dto.ts` | `src/trips/dto/create-trip.dto.ts` |
| WebSocket gateway | Not applicable | `src/tracking/tracking.gateway.ts` |

Both services also contain:

- `src/common/pipes/parse-object-id.pipe.ts`: validates MongoDB ObjectIds.
- `src/common/interceptors/logging.interceptor.ts`: logs method, URL and request duration.
- `src/common/guards/jwt-auth.guard.ts`: verifies JWTs and sets request.user.
- `src/common/guards/roles.guard.ts`: checks permitted roles.
- `src/common/decorators/roles.decorator.ts`: declares required roles.
- `src/main.ts`: enables CORS, global validation and logging, and starts the service.
- `src/app.module.ts`: configures MongoDB and imports the resource module.

No update DTO is needed because neither service has a general update endpoint.

## 8. Integration with teammate services

- API Gateway: forwards `/api/routes` and `/api/trips` to the correct services and forwards `/tracking-socket` connections.
- Auth Service: issues HS256 JWTs. Each transportation service verifies the token using the shared JWT_SECRET.
- Route Service: Trip Service fetches the selected route directly, copies its name and stops, and sets the initial location.
- Event Service (Student 4): Trip Service fetches event details when an event ID is provided. Event Service can retrieve related trips using `GET /trips?eventId=<id>`.
- Frontend: uses the shared API and authentication helpers and includes bus navigation links.

Direct integration requests use Axios and forward the caller's Authorization header.

## 9. Deployment

| Part | Platform | Where |
| --- | --- | --- |
| route-service, trip-service, inside the Railway service `social` | Railway (Docker) | reached only through the gateway |
| API Gateway | Railway, service `core` | https://core-production-7e1c05e2.up.railway.app |
| Frontend | Vercel | https://service-project-eight.vercel.app/buses/about |
| Databases | MongoDB Atlas | no public URL |

The 14 processes run as 3 Railway services (`core`, `shop`, `social`). Each one is still its own Node process with its own port and database. See [deployment.md](deployment.md).

Environment variable names (no secret values):

| Component | Variables |
|---|---|
| Route Service | PORT, MONGODB_URI, JWT_SECRET |
| Trip Service | PORT, MONGODB_URI, JWT_SECRET, ROUTE_SERVICE_URL, EVENT_SERVICE_URL |
| Gateway | ROUTE_SERVICE_URL, TRIP_SERVICE_URL (plus other team service variables) |
| Frontend | NEXT_PUBLIC_GATEWAY_URL, GATEWAY_URL |

## 10. How to run and test locally

### Run the services

From each service folder (`services/route-service` and `services/trip-service`), copy `.env.example` to `.env` if it does not already exist, configure MongoDB Atlas and the shared JWT secret, and run:

```powershell
npm ci
npm run start:dev
```

Start the team Auth Service, Event Service and Gateway with their required configuration. In the frontend folder, install dependencies and start the app:

```powershell
npm ci
npm run dev
```

Open `http://localhost:3000/buses/about`.

To demonstrate actual SSG and ISR behavior, use `npm run build` followed by `npm start` in the frontend folder with the required services available.

### Test procedure and expected results

All examples in this document use illustrative test data. The following are expected results, not recorded runtime test results.

| Test | Expected result |
|---|---|
| GET /api/routes on an initially empty database | Two seeded routes, each with four stops |
| Restart Route Service | Existing routes remain without duplicate seeds |
| GET /api/routes/<id> | 200, correct route and ordered stops |
| GET /api/routes/abc | 400, invalid ObjectId |
| POST /api/routes without a token | 401 |
| POST /api/routes with a student token | 403 |
| POST /api/routes with valid admin token and body | 201, created route |
| POST /api/routes with duplicate name | 409 |
| Create trip using admin token | 201, trip is saved with copied route information |
| Create trip with valid event ID | Event title is copied |
| Book trip using student token | User ID is added to bookedBy |
| Repeat booking | No duplicate user ID |
| Book a full trip with another student | 409 Bus is full |
| GET /api/trips/me | 200, only trips booked by the authenticated user |
| Open My Trips without login | Redirect to login |
| Open tracking in two browsers and start trip | Both receive live updates and finish at the last stop |

### Verification and screenshots

Route Service and Trip Service builds passed using `npm run build`. Frontend TypeScript checking passed using `npx tsc --noEmit`. The About page and unauthenticated My Trips redirect were checked locally. Full database, authentication, Postman and two-browser tracking tests are to be recorded after integration.

Add actual screenshots here after testing. Local screenshots may use sample data if clearly labelled. Do not present mock data as proof of successful service integration.

- SSG: About page.
- ISR: Route details page.
- SSR: My Trips page.
- CSR: Live tracking page.

Additional API and tracking evidence:

- Screenshot 1: Postman route list and seeded routes.
- Screenshot 2: Postman trip creation and booking.
- Screenshot 3: My Trips page with a booked trip.
- Screenshot 4: Two browsers showing live bus tracking.

