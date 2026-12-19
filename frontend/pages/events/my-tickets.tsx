// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs on the server for EVERY request.
// Good here, because the page is private and different for each student.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { AlertIcon, ArrowRightIcon, CheckCircleIcon, TicketIcon } from "@/components/Icons";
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

  // Not logged in -> go to the login page, then come back here
  if (!token) {
    return { redirect: { destination: "/login?next=/events/my-tickets", permanent: false } };
  }

  try {
    const tickets = await serverFetch("/api/tickets/me", token);
    return { props: { tickets, error: null } };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return { props: { tickets: [], error: message } };
  }
};

export default function MyTicketsPage({ tickets, error }: Props) {
  const used = tickets.filter((ticket) => ticket.checkedIn).length;

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>My tickets · Campus Hub</title>
      </Head>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <TicketIcon size={16} /> Event tickets
          </span>
          <h1 className={styles.pageTitle}>My tickets</h1>
          <p className={styles.pageSubtitle}>Show the code at the door, and an admin checks you in.</p>
        </div>
        <Link href="/events/about" className="btn btn-primary">
          Find events <ArrowRightIcon size={18} />
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>
            {error}.{" "}
            <Link href="/login?next=/events/my-tickets" className={styles.link}>
              Log in again
            </Link>
          </span>
        </div>
      )}

      {!error && tickets.length === 0 && (
        <div className="card empty fade-in">
          <span className="empty-icon">
            <TicketIcon size={26} />
          </span>
          <h2>You have no tickets yet.</h2>
          <p>When you get a ticket for an event, its code shows up here.</p>
          <Link href="/events/about" className="btn btn-primary">
            See the events
          </Link>
        </div>
      )}

      {tickets.length > 0 && (
        <div className="fade-in">
          <section className={styles.stats} aria-label="Summary">
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <TicketIcon size={16} /> Total tickets
              </span>
              <div className={styles.statValue}>{tickets.length}</div>
            </div>
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <CheckCircleIcon size={16} /> Checked in
              </span>
              <div className={styles.statValue}>{used}</div>
            </div>
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <TicketIcon size={16} /> Still to use
              </span>
              <div className={styles.statValue}>{tickets.length - used}</div>
            </div>
          </section>

          <ul className={styles.ticketList}>
            {tickets.map((ticket) => (
              <li key={ticket._id} className={`card ${styles.ticketCard} ${ticket.checkedIn ? styles.used : ""}`}>
                <span className={styles.iconTile}>
                  <TicketIcon />
                </span>
                <div className={styles.ticketInfo}>
                  <h2 className={styles.ticketTitle}>{ticket.eventTitle ?? "Event"}</h2>
                  <Link href={`/events/${ticket.eventId}`} className={styles.link}>
                    Event details
                  </Link>
                </div>
                <div className={styles.ticketSide}>
                  <span className={styles.code}>{ticket.code}</span>
                  <span className={`badge badge-dot ${ticket.checkedIn ? "badge-success" : "badge-warning"}`}>
                    {ticket.checkedIn ? "Checked in" : "Not checked in"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
