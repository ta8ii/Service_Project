# Who is responsible for what

Site: https://service-project-eight.vercel.app | Gateway: https://core-production-7e1c05e2.up.railway.app

| Student | Feature | Code folders | Real-time method | Admin dashboard tabs | Document |
| --- | --- | --- | --- | --- | --- |
| 1 (Omar) | Auth, courses, enrollments | `auth-service`, `course-service`, `enrollment-service` | SSE | Seats, Enrollments, Users | [student-1](student-1-courses.md) |
| 2 (Yosry) | Cafeteria, **API Gateway**, **admin dashboard**, **deployment** | `gateway`, `menu-service`, `order-service`, `pages/admin`, `deploy` | Webhooks | All of it; Orders and Webhooks are his own data | [student-2](student-2-cafeteria.md) |
| 3 (Mohamed) | Library, frontend shell | `book-service`, `borrowing-service` | Long polling | Library | [student-3](student-3-library.md) |
| 4 (Sandra Philip) | Events and tickets | `event-service`, `ticket-service` | Short polling | Tickets | [student-4](student-4-events.md) |
| 5 | Study groups and chat | `group-service`, `message-service` | WebSockets | none | [student-5](student-5-chat.md) |
| 6 (Janna Emad) | Buses | `route-service`, `trip-service` | WebSockets | Buses | [student-6](student-6-buses.md) |

Every student also has four Next.js pages (SSG, ISR, SSR, CSR) and the NestJS parts of their two services. The details are at the top of each document.

## Before the discussion

Each student should:
- [ ] Read "What I am responsible for" at the top of their document.
- [ ] Try their real-time feature on the deployed site.
- [ ] Add screenshots to their document.

Still missing for the whole team: a NestJS exception filter, and unit tests in most services.
