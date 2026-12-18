// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
// The HTML never changes until the next build. Good here, because the rules rarely change.
import type { GetStaticProps } from "next";
import Link from "next/link";
import { serverFetch } from "@/lib/api";
import styles from "./events.module.css";

type EventLink = { _id: string; title: string; location: string; date: string };
type Props = { events: EventLink[] };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    const events = await serverFetch("/api/events");
    return {
      props: {
        // Keep only the fields that the page shows
        events: events.map((event: EventLink) => ({
          _id: event._id,
          title: event.title,
          location: event.location,
          date: event.date,
        })),
      },
    };
  } catch {
    // The API is down during the build: do not crash, show an empty list
    return { props: { events: [] } };
  }
};

const steps = [
  "Log in and open the live page of an event.",
  "Press \"Get ticket\". Each student gets one ticket per event.",
  "Find your ticket code in \"My tickets\".",
  "Show the code at the door, and an admin checks you in.",
];

// Writes one part of a date, for example only the day.
// A fixed time zone, so the server and the browser print the same text.
function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date).toLocaleString("en-GB", {
    ...options,
    timeZone: "Africa/Cairo",
  });
}

export default function AboutEventsPage({ events }: Props) {
  return (
    <main className={styles.page}>
      <header className={styles.band}>
        <div className={styles.container}>
          <h1 className={styles.title}>Campus events</h1>
          <p className={styles.intro}>
            Talks, concerts and activities for all students. Pick an event and
            get your ticket.
          </p>
          <Link href="/events/my-tickets" className={styles.buttonLight}>
            My tickets
          </Link>
        </div>
      </header>

      <div className={styles.container}>
        {events.length === 0 && (
          <p className={styles.empty}>There are no events right now.</p>
        )}
        <div className={styles.tickets}>
          {events.map((event, index) => (
            <Link
              key={event._id}
              href={`/events/${event._id}`}
              // The first ticket lies on the dark band
              className={`${styles.ticket} ${index === 0 ? styles.onBand : ""}`}
            >
              <div className={styles.ticketMain}>
                <h2 className={styles.ticketTitle}>{event.title}</h2>
                <p className={styles.ticketText}>{event.location}</p>
              </div>
              <div className={styles.stub}>
                <p className={styles.day}>{datePart(event.date, { day: "numeric" })}</p>
                <p className={styles.month}>
                  {datePart(event.date, { month: "long", year: "numeric" })}
                </p>
              </div>
            </Link>
          ))}
        </div>

        <h2 className={styles.heading}>How tickets work</h2>
        <ol className={styles.steps}>
          {steps.map((step, index) => (
            <li key={step}>
              <p className={styles.stepNumber}>{index + 1}</p>
              <p>{step}</p>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
