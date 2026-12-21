# Campus Hub

Campus Hub is one web app for daily university life, built as microservices.
Students sign in once, then use courses, the cafeteria, the library, events, study groups and the campus bus.
The browser talks only to the Next.js frontend, which calls one API Gateway.
The gateway forwards each request to the service that owns it (auth-service plus 12 microservices).
Every service has its own MongoDB database and its own real-time method (SSE, webhook, polling or WebSockets).

## Online

- Site: https://service-project-eight.vercel.app
- API Gateway: https://core-production-7e1c05e2.up.railway.app
- Admin dashboard: `/admin` (admin account only)
- Who is responsible for what: [docs/team-responsibilities.md](docs/team-responsibilities.md)

## Folder layout

```
frontend/                      Next.js app (Vercel)
gateway/                       API Gateway
auth-service/                  Login and JWT (Student 1)
services/course-service/       Student 1
services/enrollment-service/   Student 1
services/menu-service/         Student 2
services/order-service/        Student 2
services/book-service/         Student 3
services/borrowing-service/    Student 3
services/event-service/        Student 4
services/ticket-service/       Student 4
services/group-service/        Student 5
services/message-service/      Student 5
services/route-service/        Student 6
services/trip-service/         Student 6
docs/                          Architecture and deployment notes
postman/                       Postman collections
```

## Ports

| Part | Port | Database |
| --- | --- | --- |
| frontend | 3000 | - |
| gateway | 4000 | - |
| auth-service | 4001 | campus_auth |
| course-service | 5001 | campus_courses |
| enrollment-service | 5002 | campus_enrollments |
| menu-service | 5003 | campus_menu |
| order-service | 5004 | campus_orders |
| book-service | 5005 | campus_books |
| borrowing-service | 5006 | campus_borrowings |
| event-service | 5007 | campus_events |
| ticket-service | 5008 | campus_tickets |
| group-service | 5009 | campus_groups |
| message-service | 5010 | campus_messages |
| route-service | 5011 | campus_routes |
| trip-service | 5012 | campus_trips |

## Run everything locally

For the gateway and each service (run inside its own folder):

```
cp .env.example .env     # then fill in the real values
npm install
npm run start:dev
```

For the frontend:

```
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

## Team rules

- One branch per student: `student-1` to `student-6`.
- Only touch your own folders.
- Open a Pull Request to `main`. Do not push to `main` directly.
- Never commit `.env`.
