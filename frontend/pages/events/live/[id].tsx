// RENDERING METHOD: CSR (Client-Side Rendering)
// There is no getStaticProps or getServerSideProps. The browser loads the data with useEffect.
//
// REAL-TIME METHOD: HTTP short polling
// Every 5 seconds the browser asks the server: "what are the numbers now?"
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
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
      setMessage("Please log in first.");
      return;
    }
    setBuying(true);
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

  // The small tickets on the page. A big event would need too many,
  // so we draw 50 at most and keep the same proportion.
  const total = stats?.totalTickets ?? 0;
  const miniCount = Math.min(total, 50);
  const miniLeft = stats ? Math.ceil((stats.ticketsLeft / total) * miniCount) : 0;

  return (
    <main className={styles.page}>
      <header className={styles.band}>
        <div className={styles.container}>
          <h1 className={styles.title}>{title || "Live tickets"}</h1>
        </div>
      </header>

      <div className={styles.container}>
        <section className={styles.board}>
          {!stats && !connectionError && <p>Loading the numbers...</p>}

          {stats && (
            <>
              <div className={styles.boardTop}>
                <div>
                  <p className={styles.bigNumber} data-testid="tickets-left">
                    {stats.ticketsLeft}
                  </p>
                  <p className={styles.ticketText}>
                    tickets left of {stats.totalTickets}
                  </p>
                </div>
                <div className={styles.numbers}>
                  <div>
                    <p className={styles.number} data-testid="sold">
                      {stats.sold}
                    </p>
                    <p>sold</p>
                  </div>
                  <div>
                    <p className={styles.number} data-testid="attended">
                      {stats.attendedCount}
                    </p>
                    <p>attended</p>
                  </div>
                </div>
              </div>

              {/* One small ticket for each ticket. The sold ones are empty.
                  aria-hidden: screen readers already read the numbers above. */}
              <div className={styles.strip} aria-hidden="true">
                {Array.from({ length: miniCount }, (_, index) => (
                  <span
                    key={index}
                    className={`${styles.mini} ${index >= miniLeft ? styles.sold : ""}`}
                  />
                ))}
              </div>
              <p>Last updated {lastUpdated}</p>
            </>
          )}

          {connectionError && (
            <p className={styles.error}>
              {connectionError}. Trying again every 5 seconds.
            </p>
          )}

          <button
            onClick={getTicket}
            disabled={!stats || soldOut || buying}
            className={styles.button}
          >
            {soldOut ? "Sold out" : buying ? "Getting your ticket..." : "Get ticket"}
          </button>

          <div role="status">
            {message && <p className={styles.message}>{message}</p>}
            {ticketCode && (
              <div className={styles.newTicket}>
                <div className={styles.ticketMain}>
                  <p className={styles.ticketTitle}>You have a ticket</p>
                  <p className={styles.ticketText}>
                    It is saved in{" "}
                    <Link href="/events/my-tickets" className={styles.link}>
                      My tickets
                    </Link>
                    .
                  </p>
                </div>
                <div className={styles.stub}>
                  <p className={styles.code}>{ticketCode}</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
