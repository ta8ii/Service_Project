// RENDERING METHOD: CSR (Client-Side Rendering)
// There is no getStaticProps or getServerSideProps. The browser loads the data with useEffect.
//
// REAL-TIME METHOD: HTTP short polling
// Every 5 seconds the browser asks the server: "what are the numbers now?"
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  TicketIcon,
  UsersIcon,
} from "@/components/Icons";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import styles from "../events.module.css";

type Stats = {
  ticketsLeft: number;
  totalTickets: number;
  sold: number;
  attendedCount: number;
};

const POLL_EVERY_MS = 5000;

// 24-hour clock in the browser's time, for example 18:05:09
function timeNow() {
  return new Date().toLocaleTimeString("en-GB");
}

export default function LiveEventPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined; // empty on the very first render

  const [title, setTitle] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [message, setMessage] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [ticketCode, setTicketCode] = useState("");
  const [buying, setBuying] = useState(false);

  // The title does not change, so we load it only once
  useEffect(() => {
    if (!id) return;
    apiFetch(`/api/events/${id}`)
      .then((event) => setTitle(event.title))
      .catch(() => setTitle(""));
  }, [id]);

  // SHORT POLLING
  useEffect(() => {
    if (!id) return;
    let pageIsOpen = true;

    async function loadStats() {
      try {
        const newStats = await apiFetch(`/api/events/${id}/stats`);
        if (!pageIsOpen) return; // the user left while we were waiting
        setStats(newStats);
        setLastUpdated(timeNow());
        setConnectionError("");
      } catch (error) {
        if (!pageIsOpen) return;
        setConnectionError(error instanceof Error ? error.message : "Error");
      }
    }

    loadStats(); // ask once now...
    const timer = setInterval(loadStats, POLL_EVERY_MS); // ...then every 5 seconds

    // Clean up: stop asking when the user leaves the page
    return () => {
      pageIsOpen = false;
      clearInterval(timer);
    };
  }, [id]);

  async function getTicket() {
    if (!getToken()) {
      setNeedsLogin(true);
      setMessage("Please log in first.");
      return;
    }
    setBuying(true);
    setNeedsLogin(false);
    setMessage("");
    try {
      const ticket = await apiFetch("/api/tickets", {
        method: "POST",
        body: JSON.stringify({ eventId: id }),
      });
      // We do not change the numbers here: the next poll brings the new ones
      setTicketCode(ticket.code);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not get a ticket");
    } finally {
      setBuying(false);
    }
  }

  const soldOut = stats?.ticketsLeft === 0;
  // How full the event is, from 0 to 100
  const soldPercent = stats && stats.totalTickets > 0 ? Math.round((stats.sold / stats.totalTickets) * 100) : 0;

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`Live tickets${title ? ` · ${title}` : ""} · Campus Hub`}</title>
      </Head>

      {id && (
        <Link href={`/events/${id}`} className={styles.backLink}>
          <ArrowLeftIcon size={16} /> Event details
        </Link>
      )}

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <span className={`${styles.liveDot} ${connectionError ? styles.liveDotOff : ""}`} />
            Live tickets
          </span>
          <h1 className={styles.pageTitle}>{title || "Live tickets"}</h1>
          <p className={styles.pageSubtitle}>The numbers update by themselves every 5 seconds.</p>
        </div>
      </div>

      {connectionError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          <AlertIcon size={18} />
          <span>{connectionError}. Trying again every 5 seconds.</span>
        </div>
      )}

      <section className={styles.stats} aria-label="Ticket numbers" aria-busy={!stats}>
        <div className={`card ${styles.stat}`}>
          <span className={styles.statLabel}>
            <TicketIcon size={16} /> Tickets left
          </span>
          {stats ? (
            <div className={styles.statValue}>
              <span data-testid="tickets-left">{stats.ticketsLeft}</span>
              <small>of {stats.totalTickets}</small>
            </div>
          ) : (
            <div className={`skeleton ${styles.statSkeleton}`} />
          )}
        </div>
        <div className={`card ${styles.stat}`}>
          <span className={styles.statLabel}>
            <CheckCircleIcon size={16} /> Sold
          </span>
          {stats ? (
            <div className={styles.statValue} data-testid="sold">
              {stats.sold}
            </div>
          ) : (
            <div className={`skeleton ${styles.statSkeleton}`} />
          )}
        </div>
        <div className={`card ${styles.stat}`}>
          <span className={styles.statLabel}>
            <UsersIcon size={16} /> Attended
          </span>
          {stats ? (
            <div className={styles.statValue} data-testid="attended">
              {stats.attendedCount}
            </div>
          ) : (
            <div className={`skeleton ${styles.statSkeleton}`} />
          )}
        </div>
      </section>

      <section className={`card ${styles.board}`}>
        <div>
          <div className={styles.meterHead}>
            <span>How full the event is</span>
            <strong>{soldPercent}%</strong>
          </div>
          {/* aria-hidden: screen readers already read the numbers above */}
          <div className={styles.meter} aria-hidden="true">
            <div className={styles.meterFill} style={{ width: `${soldPercent}%` }} />
          </div>
        </div>

        <div className={styles.boardFoot}>
          <span className={styles.updated}>
            {lastUpdated ? `Last updated ${lastUpdated}` : "Loading the numbers..."}
          </span>
          <button
            onClick={getTicket}
            disabled={!stats || soldOut || buying || Boolean(ticketCode)}
            className="btn btn-primary btn-lg"
          >
            {buying && <span className="spinner" />}
            {soldOut ? "Sold out" : buying ? "Getting your ticket..." : ticketCode ? "You have a ticket" : "Get ticket"}
          </button>
        </div>

        <div role="status">
          {message && (
            <div className="alert alert-error">
              <AlertIcon size={18} />
              <span>
                {message}{" "}
                {needsLogin && (
                  <Link href={`/login?next=/events/live/${id}`} className={styles.link}>
                    Log in
                  </Link>
                )}
              </span>
            </div>
          )}
          {ticketCode && (
            <div className="alert alert-success">
              <CheckCircleIcon size={18} />
              <div className={styles.alertBody}>
                <strong>You have a ticket. Your code:</strong>
                <span>
                  <span className={styles.code}>{ticketCode}</span>
                </span>
                <span>
                  It is saved in{" "}
                  <Link href="/events/my-tickets" className={styles.link}>
                    My tickets
                  </Link>
                  .
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
