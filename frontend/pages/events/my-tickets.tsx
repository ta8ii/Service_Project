// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs on the server for EVERY request.
// Good here, because the page is private and different for each student.
import type { GetServerSideProps } from "next";
import Link from "next/link";
import { serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";
import styles from "./events.module.css";

type Ticket = {
  _id: string;
  eventId: string;
  eventTitle?: string;
  code: string;
  checkedIn: boolean;
};
type Props = { tickets: Ticket[]; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  // The login token is saved in a cookie, and the browser sends cookies to the server
  const token = getTokenFromReq(req);

  // Not logged in -> go to the login page
  if (!token) {
    return { redirect: { destination: "/login", permanent: false } };
  }

  try {
    const tickets = await serverFetch("/api/tickets/me", token);
    return { props: { tickets, error: null } };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    return { props: { tickets: [], error: message } };
  }
};

export default function MyTicketsPage({ tickets, error }: Props) {
  return (
    <main className={styles.page}>
      <header className={styles.band}>
        <div className={styles.container}>
          <h1 className={styles.title}>My tickets</h1>
          <p className={styles.intro}>
            Show the code at the door, and an admin checks you in.
          </p>
        </div>
      </header>

      <div className={styles.container}>
        {error && (
          <p className={styles.empty}>
            <span className={styles.error}>{error}.</span>{" "}
            <Link href="/login" className={styles.link}>
              Log in again
            </Link>
          </p>
        )}

        {!error && tickets.length === 0 && (
          <p className={styles.empty}>
            You have no tickets yet.{" "}
            <Link href="/events/about" className={styles.link}>
              See the events
            </Link>
          </p>
        )}

        <ul className={styles.tickets}>
          {tickets.map((ticket, index) => (
            <li
              key={ticket._id}
              className={`${styles.ticket} ${index === 0 ? styles.onBand : ""} ${
                ticket.checkedIn ? styles.used : ""
              }`}
            >
              <div className={styles.ticketMain}>
                <h2 className={styles.ticketTitle}>
                  {ticket.eventTitle ?? "Event"}
                </h2>
                <p className={styles.ticketText}>
                  <Link
                    href={`/events/${ticket.eventId}`}
                    className={styles.link}
                  >
                    Event details
                  </Link>
                </p>
              </div>
              <div className={styles.stub}>
                <p className={styles.code}>{ticket.code}</p>
                <p className={ticket.checkedIn ? styles.checkedIn : ""}>
                  {ticket.checkedIn ? "Checked in" : "Not checked in"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
