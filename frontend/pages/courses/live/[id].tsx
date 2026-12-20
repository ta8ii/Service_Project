// RENDERING METHOD: CSR (Client-Side Rendering)
// REAL-TIME METHOD: Server-Sent Events (SSE)
// The browser opens one connection, and the server pushes the new numbers.
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon, UsersIcon } from "@/components/Icons";
import { API_URL, apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import styles from "../../events/events.module.css";

type Seats = {
  courseId: string;
  enrolledCount: number;
  capacity: number;
  seatsLeft: number;
};

export default function LiveSeatsPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined; // empty on the very first render

  const [title, setTitle] = useState("");
  const [seats, setSeats] = useState<Seats | null>(null);
  const [connected, setConnected] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch(`/api/courses/${id}`)
      .then((course) => setTitle(course.title))
      .catch(() => setTitle(""));
  }, [id]);

  // SERVER-SENT EVENTS
  useEffect(() => {
    if (!id) return;
    const source = new EventSource(`${API_URL}/api/courses/${id}/seats/stream`);
    source.onopen = () => setConnected(true);
    source.onmessage = (event) => setSeats(JSON.parse(event.data));
    source.onerror = () => setConnected(false); // the browser reconnects by itself
    return () => source.close(); // close the stream when leaving the page
  }, [id]);

  async function enroll() {
    if (!getToken()) {
      setNeedsLogin(true);
      setMessage("Please log in first.");
      return;
    }
    setEnrolling(true);
    setNeedsLogin(false);
    setMessage("");
    try {
      await apiFetch("/api/enrollments", {
        method: "POST",
        body: JSON.stringify({ courseId: id }),
      });
      // We do not change the numbers here: the stream brings the new ones
      setEnrolled(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not enroll");
    } finally {
      setEnrolling(false);
    }
  }

  const full = seats?.seatsLeft === 0;

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`Live seats${title ? ` · ${title}` : ""} · Campus Hub`}</title>
      </Head>

      {id && (
        <Link href={`/courses/${id}`} className={styles.backLink}>
          <ArrowLeftIcon size={16} /> Course details
        </Link>
      )}

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <span className={`${styles.liveDot} ${connected ? "" : styles.liveDotOff}`} />
            {connected ? "Live seats" : "Connecting..."}
          </span>
          <h1 className={styles.pageTitle}>{title || "Live seats"}</h1>
          <p className={styles.pageSubtitle}>The numbers change the moment somebody enrolls.</p>
        </div>
      </div>

      <section className={styles.stats} aria-label="Seat numbers" aria-live="polite" aria-busy={!seats}>
        {(
          [
            ["Seats left", seats?.seatsLeft],
            ["Enrolled", seats?.enrolledCount],
            ["Capacity", seats?.capacity],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className={`card ${styles.stat}`}>
            <span className={styles.statLabel}>
              <UsersIcon size={16} /> {label}
            </span>
            {value === undefined ? (
              <div className={`skeleton ${styles.statSkeleton}`} />
            ) : (
              <div className={styles.statValue}>{value}</div>
            )}
          </div>
        ))}
      </section>

      <section className={`card ${styles.board}`}>
        <button
          onClick={enroll}
          disabled={!seats || full || enrolling || enrolled}
          className="btn btn-primary btn-lg"
          style={{ justifySelf: "start" }}
        >
          {enrolling && <span className="spinner" />}
          {enrolled ? "You are enrolled" : full ? "Course is full" : enrolling ? "Enrolling..." : "Enroll"}
        </button>

        <div role="status">
          {message && (
            <div className="alert alert-error">
              <AlertIcon size={18} />
              <span>
                {message}{" "}
                {needsLogin && (
                  <Link href={`/login?next=/courses/live/${id}`} className={styles.link}>
                    Log in
                  </Link>
                )}
              </span>
            </div>
          )}
          {enrolled && (
            <div className="alert alert-success">
              <CheckCircleIcon size={18} />
              <span>
                You are enrolled! See it in{" "}
                <Link href="/courses/my" className={styles.link}>
                  My courses
                </Link>
                .
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
