# Deployment guide (for the whole team)

Owner: User 4 (Student 4)

| Part | Where it runs | Who deploys it |
| --- | --- | --- |
| Databases | MongoDB Atlas, one cluster | Student 4, once for the team |
| Microservices, auth-service, gateway | Render | Each student, from their own account |
| Frontend | Vercel | Student 3 |

**Never put real passwords or secrets in GitHub.** Share them privately.

## 1. MongoDB Atlas (Student 4, once)

1. Create an account at https://www.mongodb.com/atlas and create a project called `campus-hub`.
2. Create a cluster. Choose the **Free** one (also called M0) and name it `campus-hub`.
3. Under **Database Access**, add a database user. Use a long password with letters and numbers only, because symbols such as `@` or `/` break the connection string.
4. Under **Network Access**, add the IP address `0.0.0.0/0` (allow access from anywhere). The free Render services do not have one fixed address of their own, so this is needed. The password is then the only protection, so keep it private.
5. Press **Connect**, choose **Drivers**, and copy the connection string.
6. Put the database name before the `?`:

```
mongodb+srv://<user>:<password>@<cluster-host>/<database-name>?retryWrites=true&w=majority
```

You do not need to create the databases. MongoDB creates each one when its service saves the first document.

| Service | Database name | Service | Database name |
| --- | --- | --- | --- |
| auth-service | `campus_auth` | borrowing-service | `campus_borrowings` |
| course-service | `campus_courses` | event-service | `campus_events` |
| enrollment-service | `campus_enrollments` | ticket-service | `campus_tickets` |
| menu-service | `campus_menu` | group-service | `campus_groups` |
| order-service | `campus_orders` | message-service | `campus_messages` |
| book-service | `campus_books` | route-service | `campus_routes` |
| | | trip-service | `campus_trips` |

## 2. One JWT secret for everyone

All services must use **the same** `JWT_SECRET`. If one service has a different value, it answers 401 to every logged-in user. One person creates it and shares it privately:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 3. Render (gateway, auth-service and every microservice)

Repeat for each service:

1. Log in at https://render.com with GitHub and choose **New > Web Service**.
2. Select the `campus-hub` repository.
3. Fill in the form:

| Setting | Value |
| --- | --- |
| Name | for example `campus-event-service` |
| Branch | `main` |
| Root Directory | the service folder, for example `services/event-service` |
| Runtime | Node |
| Build Command | `npm install && npm run build` |
| Start Command | `npm run start:prod` |
| Instance Type | Free |

4. Under **Environment Variables**, add every name from that folder's `.env.example`, with the real values.
5. Press **Deploy** and wait until the log shows that the service is running.
6. Open the service URL and test one public route, for example `https://<your-service>.onrender.com/events`.

## 4. Vercel (frontend)

1. Log in at https://vercel.com with GitHub, choose **Add New > Project** and import `campus-hub`.
2. Set **Root Directory** to `frontend`. Vercel detects Next.js by itself.
3. Add two environment variables. Both have the same value, the gateway's Render URL with no `/` at the end:
   - `NEXT_PUBLIC_GATEWAY_URL`
   - `GATEWAY_URL`
4. Press **Deploy**.

## 5. Order of deployment

1. Deploy auth-service and all 12 microservices. Some need each other's URLs before those exist. Put any temporary value, such as `http://localhost`, and fix it in step 2.
2. Collect all the URLs in the table in section 7. Then every student puts the real `..._SERVICE_URL` values in Render.
3. order-service also needs `PUBLIC_URL`. This is **its own** Render URL, not the gateway's.
4. Put all the service URLs in the gateway's variables and deploy the gateway.
5. Open every service once, so that nothing is sleeping.
6. Deploy the frontend **last**. Its SSG and ISR pages load data from the gateway during the build.

If the services were sleeping during the frontend build, the SSG pages will have empty lists. Wake the services and press **Redeploy** in Vercel.

## 6. Environment variable names

Every service needs `PORT`, `MONGODB_URI` and `JWT_SECRET`. The table shows what each one needs in addition.

| Folder | Extra variables | `.env.example` |
| --- | --- | --- |
| `auth-service` | none | waiting for Student 1 |
| `services/course-service` | none | waiting for Student 1 |
| `services/enrollment-service` | `COURSE_SERVICE_URL`, `GROUP_SERVICE_URL` | waiting for Student 1 |
| `services/menu-service` | none | waiting for Student 2 |
| `services/order-service` | `MENU_SERVICE_URL`, `EVENT_SERVICE_URL`, `WEBHOOK_SECRET`, `PUBLIC_URL` | waiting for Student 2 |
| `services/book-service` | `COURSE_SERVICE_URL` | waiting for Student 3 |
| `services/borrowing-service` | `BOOK_SERVICE_URL` | waiting for Student 3 |
| `services/event-service` | `TRIP_SERVICE_URL` | done |
| `services/ticket-service` | `EVENT_SERVICE_URL` | done |
| `services/group-service` | `ENROLLMENT_SERVICE_URL` | waiting for Student 5 |
| `services/message-service` | `GROUP_SERVICE_URL` | waiting for Student 5 |
| `services/route-service` | none | waiting for Student 6 |
| `services/trip-service` | `ROUTE_SERVICE_URL`, `EVENT_SERVICE_URL` | waiting for Student 6 |

Two folders are different, because they have no database and do not check tokens:

| Folder | Variables | `.env.example` |
| --- | --- | --- |
| `gateway` | `PORT`, `AUTH_SERVICE_URL`, and one `<NAME>_SERVICE_URL` for each of the 12 microservices | waiting for Student 2 |
| `frontend` | `NEXT_PUBLIC_GATEWAY_URL`, `GATEWAY_URL` | waiting for Student 3 (temporary one added) |

## 7. Online URLs (the team fills this in)

| Service | Owner | Render URL | Status |
| --- | --- | --- | --- |
| auth-service | Student 1 | | |
| course-service | Student 1 | | |
| enrollment-service | Student 1 | | |
| gateway | Student 2 | | |
| menu-service | Student 2 | | |
| order-service | Student 2 | | |
| book-service | Student 3 | | |
| borrowing-service | Student 3 | | |
| event-service | Student 4 | | |
| ticket-service | Student 4 | | |
| group-service | Student 5 | | |
| message-service | Student 5 | | |
| route-service | Student 6 | | |
| trip-service | Student 6 | | |
| frontend (Vercel) | Student 3 | | |

## 8. Day of the discussion

A free Render service sleeps after 15 minutes without visitors, and needs about one minute to wake up. Each Render workspace gets 750 free hours per month ([Render docs](https://render.com/docs/free)).

- [ ] 10 minutes before: open every URL in section 7, then keep the tabs open and refresh them.
- [ ] Register a new student and log in.
- [ ] Log in as the admin.
- [ ] SSE (Student 1): `/courses/live/<id>` updates after an enrollment.
- [ ] Webhooks (Student 2): an order changes from pending to paid.
- [ ] Long polling (Student 3): `/library/wait/<bookId>` updates when the book is returned.
- [ ] Short polling (Student 4): `/events/live/<id>` updates within 5 seconds.
- [ ] WebSockets (Student 5): two browsers chat in one group.
- [ ] WebSockets (Student 6): `/buses/track/<id>` moves after the trip starts.
- [ ] Check that at least one event has a future date and tickets left.

## 9. Common problems

| Problem | Likely reason |
| --- | --- |
| The log says `Could not connect to any servers` | `0.0.0.0/0` is missing in Atlas Network Access |
| The log says `bad auth` | Wrong user or password in `MONGODB_URI` |
| `Missing environment variable: ...` | That name was not added in Render |
| 401 on every request, even after login | `JWT_SECRET` is not the same in all services |
| 502 from event-service or ticket-service | The other service is sleeping, or its `_SERVICE_URL` is wrong |
| `nest: not found` during the build | Change the build command to `npm install --include=dev && npm run build` |
| The frontend still calls the old gateway | `NEXT_PUBLIC_` values are saved at build time, so redeploy the frontend |
