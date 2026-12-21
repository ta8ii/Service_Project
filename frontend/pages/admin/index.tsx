// ADMIN DASHBOARD
// RENDERING METHOD: SSR. The server checks that the token belongs to an admin, then loads
// every list. Students who open this URL are sent away before any data is read.
// REAL-TIME: the Orders and Webhooks tabs poll every 3 seconds (new payments flash), and the
// Seats tab opens one Server-Sent Events stream for each course. The Buses tab receives live
// bus positions over a WebSocket (Socket.IO). Both tabs show the messages as they arrive.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL, apiFetch, serverFetch } from "@/lib/api";
import { getTokenFromReq, readUser } from "@/lib/auth";
import styles from "./admin.module.css";

type UserRow = { id: string; name: string; email: string; role: string; studentId?: string; faculty?: string };
type Order = {
  _id: string;
  userId: string;
  items: { name: string; qty: number }[];
  total: number;
  eventTitle?: string;
  paymentStatus: "pending" | "paid" | "failed";
  paymentRef?: string;
  createdAt: string;
};
type Webhook = { _id: string; orderId: string; status: string; paymentRef: string; receivedAt: string };
type Ticket = { _id: string; userId: string; eventTitle?: string; code: string; checkedIn: boolean; createdAt: string };
type Borrowing = {
  _id: string;
  userId: string;
  bookTitle: string;
  status: "borrowed" | "returned";
  borrowedAt: string;
  returnedAt?: string;
};
type Enrollment = { _id: string; userId: string; userName: string; courseId: string; courseTitle: string; createdAt: string };
type Course = { _id: string; title: string; code?: string; capacity: number };
type BusRoute = { _id: string; name: string };
type Trip = { _id: string; routeName: string; departureTime: string; seats: number; bookedBy: string[]; status: string };
type BusPosition = { tripId: string; lat: number; lng: number; nextStop: string | null; status: string };
type LogLine = { id: number; time: string; text: string };
type Seats = { enrolledCount: number; capacity: number; seatsLeft: number };

type Props = {
  users: UserRow[];
  orders: Order[];
  webhooks: Webhook[];
  tickets: Ticket[];
  borrowings: Borrowing[];
  enrollments: Enrollment[];
  courses: Course[];
  trips: Trip[];
  errors: string[];
};

// One failing service must not break the whole dashboard
async function load<T>(path: string, token: string, errors: string[], label: string): Promise<T[]> {
  try {
    return await serverFetch<T[]>(path, token);
  } catch (error) {
    errors.push(`${label}: ${error instanceof Error ? error.message : "failed"}`);
    return [];
  }
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  const token = getTokenFromReq(req);
  const user = readUser(token);
  if (!token || !user) return { redirect: { destination: "/login?next=/admin", permanent: false } };
  if (user.role !== "admin") return { redirect: { destination: "/", permanent: false } };

  const errors: string[] = [];
  const [users, orders, webhooks, tickets, borrowings, enrollments, courses, trips] = await Promise.all([
    load<UserRow>("/api/auth/users", token, errors, "Users"),
    load<Order>("/api/orders", token, errors, "Orders"),
    load<Webhook>("/api/webhooks", token, errors, "Webhooks"),
    load<Ticket>("/api/tickets", token, errors, "Tickets"),
    load<Borrowing>("/api/borrowings", token, errors, "Borrowings"),
    load<Enrollment>("/api/enrollments", token, errors, "Enrollments"),
    load<Course>("/api/courses", token, errors, "Courses"),
    load<Trip>("/api/trips", token, errors, "Trips"),
  ]);
  return { props: { users, orders, webhooks, tickets, borrowings, enrollments, courses, trips, errors } };
};

// A fixed time zone, so the server and the browser print the same text
function when(date?: string) {
  if (!date) return "-";
  return new Date(date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "Africa/Cairo" });
}

const TABS = ["Orders", "Webhooks", "Seats", "Tickets", "Library", "Enrollments", "Buses", "Users"] as const;
type Tab = (typeof TABS)[number];

// Calls "refresh" now and then every "ms" milliseconds while "active" is true
function usePoll(refresh: () => Promise<void>, active: boolean, ms = 3000) {
  useEffect(() => {
    if (!active) return;
    refresh();
    const timer = setInterval(refresh, ms);
    return () => clearInterval(timer);
  }, [refresh, active, ms]);
}

// Remembers which ids existed before, so new rows can flash
function useFreshIds(ids: string[]) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (seen.current) {
      const added = ids.filter((id) => !seen.current!.has(id));
      if (added.length) {
        setFresh(new Set(added));
        const timer = setTimeout(() => setFresh(new Set()), 2400);
        seen.current = new Set(ids);
        return () => clearTimeout(timer);
      }
    }
    seen.current = new Set(ids);
  }, [ids]);
  return fresh;
}

// The last messages that arrived on a live connection, newest first
function useLog() {
  const [lines, setLines] = useState<LogLine[]>([]);
  const count = useRef(0);
  const add = useCallback((text: string) => {
    const id = ++count.current;
    const time = new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" });
    setLines((all) => [{ id, time, text }, ...all].slice(0, 8));
  }, []);
  return [lines, add] as const;
}

function MessageLog({ title, lines, waiting }: { title: string; lines: LogLine[]; waiting: string }) {
  return (
    <div className={styles.log}>
      <h3 className={styles.logTitle}>{title}</h3>
      {lines.length === 0 ? (
        <p className={styles.muted}>{waiting}</p>
      ) : (
        <ul className={styles.logList} aria-live="polite">
          {lines.map((line) => (
            <li key={line.id}>
              <span className={styles.muted}>{line.time}</span> {line.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// One WebSocket for all trips that are not finished. The server pushes a message every time a
// bus moves, so nothing has to be asked for again and again.
function useBusSocket(trips: Trip[], active: boolean) {
  const [positions, setPositions] = useState<Record<string, BusPosition>>({});
  const [connected, setConnected] = useState(false);
  const [lines, add] = useLog();
  // A string, so the socket is only reopened when the set of trips really changes
  const watchKey = trips
    .filter((t) => t.status !== "finished")
    .map((t) => `${t._id}|${t.routeName}`)
    .join(",");

  useEffect(() => {
    if (!active || !watchKey) return;
    const names = new Map(watchKey.split(",").map((part) => part.split("|") as [string, string]));
    const socket = io(API_URL, { path: "/tracking-socket", transports: ["websocket"] });
    socket.on("connect", () => {
      setConnected(true);
      names.forEach((_, tripId) => socket.emit("watchTrip", { tripId }));
    });
    socket.on("busLocation", (data: BusPosition) => {
      setPositions((all) => ({ ...all, [data.tripId]: data }));
      // Joining a trip also sends its position; only moving buses are worth a line in the log
      if (data.status === "scheduled") return;
      add(
        `${names.get(data.tripId) ?? "Bus"} · ${data.lat.toFixed(4)}, ${data.lng.toFixed(4)} · ` +
          (data.status === "finished" ? "arrived" : `next: ${data.nextStop ?? "-"}`),
      );
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));
    return () => {
      socket.close();
    };
  }, [active, watchKey, add]);

  return { positions, connected: active && connected, lines };
}

function Empty({ text }: { text: string }) {
  return <div className={styles.empty}>{text}</div>;
}

export default function AdminPage(props: Props) {
  const [tab, setTab] = useState<Tab>("Orders");
  const [orders, setOrders] = useState(props.orders);
  const [webhooks, setWebhooks] = useState(props.webhooks);
  const [tickets, setTickets] = useState(props.tickets);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [trips, setTrips] = useState(props.trips);
  const [live, setLive] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const people = useMemo(() => new Map(props.users.map((u) => [u.id, u])), [props.users]);
  const who = (id: string) => {
    const person = people.get(id);
    return person ? (
      <>
        {person.name} <span className={styles.muted}>{person.email}</span>
      </>
    ) : (
      <span className={`${styles.mono} ${styles.muted}`}>{id}</span>
    );
  };

  // Poll the two lists that change by themselves (payments come from the webhook)
  const pollPayments = useCallback(async () => {
    try {
      const [o, w] = await Promise.all([apiFetch<Order[]>("/api/orders"), apiFetch<Webhook[]>("/api/webhooks")]);
      setOrders(o);
      setWebhooks(w);
      setLive(true);
    } catch {
      setLive(false);
    }
  }, []);
  usePoll(pollPayments, tab === "Orders" || tab === "Webhooks");

  // Buses move while a trip runs, so this list is polled too
  const pollBuses = useCallback(async () => {
    try {
      const [r, t] = await Promise.all([apiFetch<BusRoute[]>("/api/routes"), apiFetch<Trip[]>("/api/trips")]);
      setRoutes(r);
      setTrips(t);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load the buses");
    }
  }, []);
  usePoll(pollBuses, tab === "Buses");
  const busSocket = useBusSocket(trips, tab === "Buses");

  // One new trip on every route, leaving at this time tomorrow
  async function scheduleTrips() {
    setBusy("schedule");
    setMessage("");
    try {
      const departureTime = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      for (const route of routes) {
        await apiFetch("/api/trips", {
          method: "POST",
          body: JSON.stringify({ routeId: route._id, departureTime, seats: 30 }),
        });
      }
      await pollBuses();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add the trips");
    } finally {
      setBusy(null);
    }
  }

  async function startTrip(id: string) {
    setBusy(id);
    setMessage("");
    try {
      await apiFetch(`/api/trips/${id}/start`, { method: "POST" });
      await pollBuses();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the bus");
    } finally {
      setBusy(null);
    }
  }

  // A webhook only knows the order id, so the order gives us the student, the items and the amount
  const orderById = useMemo(() => new Map(orders.map((o) => [o._id, o])), [orders]);

  const freshOrders = useFreshIds(orders.map((o) => o._id));
  const freshWebhooks = useFreshIds(webhooks.map((w) => w._id));

  async function checkIn(id: string) {
    setBusy(id);
    setMessage("");
    try {
      await apiFetch(`/api/tickets/${id}/checkin`, { method: "PATCH" });
      setTickets((list) => list.map((t) => (t._id === id ? { ...t, checkedIn: true } : t)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not check in");
    } finally {
      setBusy(null);
    }
  }

  const paidTotal = orders.filter((o) => o.paymentStatus === "paid").reduce((sum, o) => sum + o.total, 0);
  const counts: Record<Tab, number> = {
    Orders: orders.length,
    Webhooks: webhooks.length,
    Seats: props.courses.length,
    Tickets: tickets.length,
    Library: props.borrowings.length,
    Enrollments: props.enrollments.length,
    Buses: trips.length,
    Users: props.users.length,
  };

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Admin · Campus Hub</title>
      </Head>

      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Admin dashboard</span>
          <h1 className={styles.title}>Everything the students did</h1>
          <p className={styles.subtitle}>Orders, payments, seats, tickets, library and accounts in one place.</p>
        </div>
      </div>

      {props.errors.length > 0 && (
        <div className="alert alert-error" role="alert">
          <span>{props.errors.join(" · ")}</span>
        </div>
      )}
      {message && (
        <div className="alert alert-error" role="alert">
          <span>{message}</span>
        </div>
      )}

      <section className={styles.stats} aria-label="Totals">
        {[
          ["Students", props.users.filter((u) => u.role === "student").length],
          ["Orders", orders.length],
          ["Paid revenue (EGP)", paidTotal],
          ["Webhooks received", webhooks.length],
          ["Enrollments", props.enrollments.length],
          ["Tickets", tickets.length],
        ].map(([label, value]) => (
          <div key={label} className={`card ${styles.stat}`}>
            <span className={styles.statLabel}>{label}</span>
            <span className={styles.statValue}>{value}</span>
          </div>
        ))}
      </section>

      <nav className={styles.tabs} aria-label="Sections">
        {TABS.map((name) => (
          <button
            key={name}
            className={`${styles.tab} ${tab === name ? styles.tabActive : ""}`}
            onClick={() => setTab(name)}
            aria-pressed={tab === name}
          >
            {name} <span className={styles.tabCount}>{counts[name]}</span>
          </button>
        ))}
      </nav>

      {tab === "Orders" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Cafeteria orders</h2>
            <span className={styles.panelNote}>
              <span className={`${styles.liveDot} ${live ? "" : styles.liveDotOff}`} />
              {live ? "Refreshes every 3 seconds" : "Connection lost, retrying..."}
            </span>
          </div>
          {orders.length === 0 ? (
            <Empty text="No orders yet." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Reference</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id} className={freshOrders.has(order._id) ? styles.fresh : ""}>
                      <td>{who(order.userId)}</td>
                      <td>
                        {order.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}
                        {order.eventTitle && <div className={styles.muted}>For: {order.eventTitle}</div>}
                      </td>
                      <td>{order.total} EGP</td>
                      <td>
                        <span className={`badge badge-${order.paymentStatus}`}>{order.paymentStatus}</span>
                      </td>
                      <td className={styles.mono}>{order.paymentRef ?? "-"}</td>
                      <td>{when(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Webhooks" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Payment webhooks</h2>
            <span className={styles.panelNote}>
              <span className={`${styles.liveDot} ${live ? "" : styles.liveDotOff}`} />
              Every call the payment company made to our server. Duplicates are logged too.
            </span>
          </div>
          {webhooks.length === 0 ? (
            <Empty text="No webhook yet. Pay an order in the cafeteria and it appears here." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Received</th>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Bought</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Order ID</th>
                    <th>Payment reference</th>
                  </tr>
                </thead>
                <tbody>
                  {webhooks.map((hook) => {
                    const order = orderById.get(hook.orderId);
                    const student = order ? people.get(order.userId) : undefined;
                    return (
                      <tr key={hook._id} className={freshWebhooks.has(hook._id) ? styles.fresh : ""}>
                        <td>{when(hook.receivedAt)}</td>
                        <td>{order ? who(order.userId) : <span className={styles.muted}>Order not found</span>}</td>
                        <td className={styles.mono}>{student?.studentId ?? "-"}</td>
                        <td>
                          {order ? order.items.map((i) => `${i.qty} × ${i.name}`).join(", ") : "-"}
                          {order?.eventTitle && <div className={styles.muted}>For: {order.eventTitle}</div>}
                        </td>
                        <td>{order ? `${order.total} EGP` : "-"}</td>
                        <td>
                          <span className={`badge badge-${hook.status === "paid" ? "paid" : "failed"}`}>{hook.status}</span>
                        </td>
                        <td className={styles.mono}>{hook.orderId}</td>
                        <td className={styles.mono}>{hook.paymentRef}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Seats" && <SeatsPanel courses={props.courses} />}

      {tab === "Tickets" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Event tickets</h2>
          </div>
          {tickets.length === 0 ? (
            <Empty text="No tickets yet." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Event</th>
                    <th>Code</th>
                    <th>Created</th>
                    <th>Check-in</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket._id}>
                      <td>{who(ticket.userId)}</td>
                      <td>{ticket.eventTitle ?? "-"}</td>
                      <td className={styles.mono}>{ticket.code}</td>
                      <td>{when(ticket.createdAt)}</td>
                      <td>
                        {ticket.checkedIn ? (
                          <span className="badge badge-paid">checked in</span>
                        ) : (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => checkIn(ticket._id)}
                            disabled={busy === ticket._id}
                          >
                            {busy === ticket._id ? "..." : "Check in"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Library" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Book borrowings</h2>
          </div>
          {props.borrowings.length === 0 ? (
            <Empty text="No borrowings yet." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Book</th>
                    <th>Status</th>
                    <th>Borrowed</th>
                    <th>Returned</th>
                  </tr>
                </thead>
                <tbody>
                  {props.borrowings.map((b) => (
                    <tr key={b._id}>
                      <td>{who(b.userId)}</td>
                      <td>{b.bookTitle}</td>
                      <td>
                        <span className={`badge ${b.status === "borrowed" ? "badge-pending" : "badge-paid"}`}>{b.status}</span>
                      </td>
                      <td>{when(b.borrowedAt)}</td>
                      <td>{when(b.returnedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Enrollments" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Course enrollments</h2>
          </div>
          {props.enrollments.length === 0 ? (
            <Empty text="No enrollments yet." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {props.enrollments.map((e) => (
                    <tr key={e._id}>
                      <td>{people.get(e.userId) ? who(e.userId) : e.userName}</td>
                      <td>{e.courseTitle}</td>
                      <td>{when(e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Buses" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Live buses (WebSocket)</h2>
            <span className={styles.panelNote}>
              <span className={`${styles.liveDot} ${busSocket.connected ? "" : styles.liveDotOff}`} />
              {busSocket.connected ? "WebSocket connected" : "WebSocket not connected"}
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={scheduleTrips}
              disabled={busy !== null || routes.length === 0}
            >
              {busy === "schedule" ? "Adding..." : "Add a trip on every route"}
            </button>
          </div>
          <MessageLog
            title="WebSocket messages"
            lines={busSocket.lines}
            waiting="Press Start bus: every move of the bus arrives here."
          />
          {trips.length === 0 ? (
            <Empty text="No trips yet. Add trips, then students can book and track them." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Route</th>
                    <th>Departure</th>
                    <th>Booked</th>
                    <th>Status</th>
                    <th>Live position</th>
                    <th>Bus</th>
                  </tr>
                </thead>
                <tbody>
                  {trips.map((trip) => (
                    <tr key={trip._id}>
                      <td>{trip.routeName}</td>
                      <td>{when(trip.departureTime)}</td>
                      <td>
                        {trip.bookedBy.length} / {trip.seats}
                      </td>
                      <td>
                        <span className="badge badge-cap">{busSocket.positions[trip._id]?.status ?? trip.status}</span>
                      </td>
                      <td>
                        {busSocket.positions[trip._id]?.status === "moving" ? (
                          <>
                            <span className={styles.mono}>
                              {busSocket.positions[trip._id].lat.toFixed(4)}, {busSocket.positions[trip._id].lng.toFixed(4)}
                            </span>
                            <div className={styles.muted}>Next: {busSocket.positions[trip._id].nextStop ?? "-"}</div>
                          </>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        {trip.status === "scheduled" ? (
                          <button className="btn btn-secondary btn-sm" onClick={() => startTrip(trip._id)} disabled={busy !== null}>
                            {busy === trip._id ? "..." : "Start bus"}
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Users" && (
        <section className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Accounts</h2>
          </div>
          {props.users.length === 0 ? (
            <Empty text="No accounts found." />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Student ID</th>
                    <th>Faculty</th>
                  </tr>
                </thead>
                <tbody>
                  {props.users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge ${u.role === "admin" ? "badge-accent" : ""}`}>{u.role}</span>
                      </td>
                      <td>{u.studentId ?? "-"}</td>
                      <td>{u.faculty ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// Live seats. Each watched course has its own Server-Sent Events stream. A browser allows only
// about 6 open connections to one server, so at most MAX_WATCH streams are open at the same time
// (the rest of the connections stay free for the other requests of the page).
const MAX_WATCH = 4;

function SeatsPanel({ courses }: { courses: Course[] }) {
  const [watched, setWatched] = useState<string[]>(() => courses.slice(0, MAX_WATCH).map((c) => c._id));
  const [seats, setSeats] = useState<Record<string, Seats>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [lines, add] = useLog();
  const last = useRef(new Map<string, number>()); // enrolled count of the previous message

  // One stream for each watched course. Changing the list reopens them, and leaving the tab closes them.
  useEffect(() => {
    const sources = watched.map((id) => {
      const source = new EventSource(`${API_URL}/api/courses/${id}/seats/stream`);
      source.onopen = () => setOpen((all) => ({ ...all, [id]: true }));
      source.onmessage = (event) => {
        const data: Seats = JSON.parse(event.data);
        setSeats((all) => ({ ...all, [id]: data }));
        if (last.current.get(id) === data.enrolledCount) return;
        last.current.set(id, data.enrolledCount);
        const course = courses.find((c) => c._id === id);
        add(`${course?.code ?? course?.title ?? id} · ${data.enrolledCount} / ${data.capacity} enrolled · ${data.seatsLeft} left`);
      };
      source.onerror = () => setOpen((all) => ({ ...all, [id]: false })); // the browser reconnects by itself
      return source;
    });
    return () => sources.forEach((source) => source.close());
  }, [watched, courses, add]);

  const toggle = (id: string) =>
    setWatched((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < MAX_WATCH ? [...list, id] : list));
  const connected = watched.filter((id) => open[id]).length;

  return (
    <section className={`card ${styles.panel}`}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Live course seats (SSE)</h2>
        <span className={styles.panelNote}>
          <span className={`${styles.liveDot} ${connected ? "" : styles.liveDotOff}`} />
          Watching {watched.length} of at most {MAX_WATCH} ({connected} connected)
        </span>
      </div>
      <MessageLog title="SSE messages" lines={lines} waiting="A message arrives here when a student enrolls or drops." />
      {courses.length === 0 ? (
        <Empty text="No courses yet." />
      ) : (
        <div className={styles.seatGrid}>
          {courses.map((course) => {
            const isWatched = watched.includes(course._id);
            const s = seats[course._id];
            const percent = s && s.capacity > 0 ? Math.round((s.enrolledCount / s.capacity) * 100) : 0;
            return (
              <div key={course._id} className={styles.seatCard}>
                <h3 className={styles.seatTitle}>
                  {course.code ? `${course.code} · ` : ""}
                  {course.title}
                </h3>
                <div className={styles.bar} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                  <div className={styles.barFill} style={{ width: `${percent}%` }} />
                </div>
                <div className={styles.seatNums}>
                  <span>
                    {s
                      ? `${s.enrolledCount} / ${s.capacity} enrolled`
                      : isWatched
                        ? "Connecting..."
                        : `Capacity ${course.capacity}`}
                  </span>
                  <strong>{s && isWatched ? `${s.seatsLeft} left` : ""}</strong>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggle(course._id)}
                  disabled={!isWatched && watched.length >= MAX_WATCH}
                >
                  {isWatched ? "Stop watching" : "Watch live"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
