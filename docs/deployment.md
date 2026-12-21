# Deployment guide

Done by Student 2. **Never put real passwords or secrets in GitHub.**

| Part | Where it runs | Online URL |
| --- | --- | --- |
| Frontend | Vercel, root directory `frontend` | https://service-project-eight.vercel.app |
| Gateway, auth, course, enrollment, menu | Railway service `core` | https://core-production-7e1c05e2.up.railway.app |
| order, book, borrowing, event, ticket | Railway service `shop` | private |
| group, message, route, trip | Railway service `social` | private |
| Databases | MongoDB Atlas, one cluster, one database per service | private |

## 1. MongoDB Atlas (once for the team)

1. Create an account at https://www.mongodb.com/atlas and create a project called `campus-hub`.
2. Create a cluster. Choose the **Free** one (also called M0) and name it `campus-hub`.
3. Under **Database Access**, add a database user. Use a long password with letters and numbers only, because symbols such as `@` or `/` break the connection string.
4. Under **Network Access**, add the IP address `0.0.0.0/0` (allow access from anywhere). The hosting services do not have one fixed address of their own, so this is needed. The password is then the only protection, so keep it private.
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

## 2. Railway (backend)

Create 3 services from the GitHub repository, named exactly `core`, `shop` and `social` (they find each other by these names on the private network). Railway builds the root `Dockerfile`, and `deploy/group.mjs` installs, builds and starts the services of the group.

| Variable | `core` | `shop` and `social` |
| --- | --- | --- |
| `SERVICE_GROUP` | `core` | `shop` / `social` |
| `MONGODB_BASE_URI` | the Atlas connection string (the script puts each database name in it) | `${{core.MONGODB_BASE_URI}}` |
| `JWT_SECRET` | a long random value | `${{core.JWT_SECRET}}` |
| `PORT` | `4000` | not needed |
| `ADMIN_PASSWORD` | the password of `admin@campus.edu` | not needed |

For `core`, generate a public domain on port 4000.

After a new push to `main`, press Ctrl+K in each changed service and choose **Deploy latest commit**: Railway does not deploy by itself here.

## 3. Vercel (frontend)

Import the repository, set **Root Directory** to `frontend`, and set `NEXT_PUBLIC_GATEWAY_URL` and `GATEWAY_URL` to the gateway URL with no `/` at the end. A push to `main` deploys by itself.

## 4. Day of the discussion

- [ ] Open the site and `https://core-production-7e1c05e2.up.railway.app/health`.
- [ ] Log in as the admin, and as a student in another window.
- [ ] Add bus trips from the admin dashboard (a finished trip cannot start again).
- [ ] Check that at least one event has a future date and tickets left.

Railway charges for the time the services run. Turn them off after the discussion.

## 5. Common problems

| Problem | Likely reason |
| --- | --- |
| The log says `Could not connect to any servers` | `0.0.0.0/0` is missing in Atlas Network Access |
| The log says `bad auth` | Wrong user or password in `MONGODB_BASE_URI` |
| 401 on every request, even after login | `JWT_SECRET` is not the same in the 3 services |
| 502 from the gateway | That service is still starting, or it stopped: read its log |
| The frontend still calls an old gateway | `NEXT_PUBLIC_` values are saved at build time, so redeploy the frontend |
