# Campus Hub — Discussion Demo Script

Based on Campus Hub - Updated, pages 6–21. Expected behavior, not recorded test results.

## Before the discussion
- Start all services, gateway and frontend, or open deployed URLs 10 minutes before the discussion.
- Import the collection and select the Local or Online environment. Set the online gateway URL when deployed. Enter the admin password privately (the contract specifies the initial demo password; confirm with Student 1). Enter the webhook secret only for manual webhook tests.
- Send Register student, Login student and Login admin. Registration generates a fresh demo email. Use that email and the configured student password in the frontend. Create a second student using the frontend registration form for two-user demos.
- Create a course, menu item, book (one copy), event, route and event-linked trip using the admin requests. IDs are saved automatically. Use the same IDs in frontend URLs. Use fresh demo records only.
- Use individual Send requests or select a dependency-ordered subset in Collection Runner. Do not run the entire collection blindly: SSE stays open, direct counter updates change state, and optional event-order/webhook requests have prerequisites. Run the payment check after at least three seconds. Leave cleanup until after demos.

## Admin dashboard (Student 2)
1. Log in as the admin at `/login?next=/admin`. Keep this window open during all the demos.
2. **Webhooks** shows each payment, **Seats** shows SSE messages, **Buses** shows WebSocket messages.
3. The steps are in section 11 of [student-2-cafeteria.md](student-2-cafeteria.md).

## Student 1 — Courses and authentication (SSE)
1. Show login and the course details at `/courses/<courseId>`.
2. Open `/courses/live/<courseId>` in two browsers. Click Enroll in one while signed in as the demo student.
3. Expected: both pages show one fewer seat immediately. Open `/courses/my` to show the enrollment. Keep the enrollment for Student 5.
4. Explain: enrollment calls the course service to update seats and joins the study group. SSE pushes the new seat count to watchers.

## Student 2 — Cafeteria and gateway (Webhooks)
1. Open `/cafeteria/checkout`, choose a menu item and optionally the demo event, then click Place order and Pay.
2. Expected: an order starts pending and becomes paid after the simulated callback (amount at most 500 EGP); the frontend polls every two seconds for the result.
3. Open `/cafeteria/orders` to show the payment status. Alternatively create and pay an order in Postman, wait at least three seconds and send Get order.
4. Explain: the gateway forwards requests; the fake payment provider sends a webhook to the order service. Show the secret-protected manual webhook only if needed, using a fresh order.

## Student 3 — Library (Long polling)
1. Open `/library/books/<bookId>` for the one-copy demo book. Student A borrows it using Postman or the wait page.
2. Student B opens `/library/wait/<bookId>` and clicks Borrow; expected: waiting for a copy after the 409 response.
3. Student A opens `/library/my` and clicks Return. Expected: B sees Available now without waiting for the full 25-second timeout, and can borrow.
4. Explain: the server holds the request until a return or timeout; the book service also supports course reading lists.

## Student 4 — Events (Short polling)
1. Open `/events/live/<eventId>` and show tickets left, sold, attended and last updated.
2. Buy a ticket from Postman or another signed-in browser. Expected: the counters change within the next five-second poll.
3. Open `/events/my-tickets` to show the ticket code. Use the admin Check in ticket request with the saved ticket ID; show attendance updating.
4. Open `/events/<eventId>` to show buses linked to the event, if the trip has been created. Show repeated stats requests in Network tab.

## Student 5 — Study groups (WebSockets)
1. Ensure two distinct students are enrolled in the same course. Open `/chat/my-groups` and select the group. If needed use Join group in Postman to save groupId for the signed-in enrolled student.
2. Open `/chat/room/<groupId>` in both browsers, with separate student sessions.
3. Send a message in each direction. Expected: both see new messages immediately, own messages on the right. Reload to show saved history.
4. Explain: authenticated Socket.IO connection at `/chat-socket`, joinGroup, sendMessage, newMessage, leaveGroup. Enrollment is checked before joining.

## Student 6 — Buses (WebSockets)
1. Open `/buses/about` and `/buses/routes/<routeId>` to show the route and ordered stops.
2. Book the scheduled trip using Postman Book trip; open `/buses/my-trips` as the same student to show the booking and tracking link.
3. Open `/buses/track/<tripId>` in two browsers before starting. Press **Start bus** in the admin dashboard, Buses tab (or send `POST /api/trips/<tripId>/start` in Postman).
4. Expected: both pages show moving bus, changing coordinates, next stop and progress; every three seconds the bus reaches the next stop, with intermediate updates. Final status is finished.
5. Explain: public Socket.IO `/tracking-socket`, watchTrip joins `trip:<id>`, busLocation broadcasts to all watchers. Unlike chat, this is one-to-many location broadcasting. Show event-linked trips using Trips by event or Event buses.

## After the demo
- Verify all requests against the merged services and record actual results in the individual documentation.
- Capture screenshots of successful tests and frontend features. Do not expose tokens, passwords or database connection strings.
- Do not reuse finished trips or already-paid orders for fresh demos; create new demo records.
