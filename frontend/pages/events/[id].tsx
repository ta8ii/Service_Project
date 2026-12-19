// RENDERING METHOD: ISR (Incremental Static Regeneration)
// The page is static and fast like SSG, but "revalidate: 60" lets Next.js rebuild it
// in the background when it is older than 60 seconds. Good for event details,
// because they change sometimes, but not every second.
import type { GetStaticPaths, GetStaticProps } from "next";
import Link from "next/link";
import { serverFetch } from "@/lib/api";
import styles from "./events.module.css";

type EventDetails = {
  _id: string;
  title: string;
  description?: string;
  location: string;
  date: string;
};
type Trip = { _id: string; routeName?: string; departureTime: string };
type Props = {
  event: EventDetails | null;
  trips: Trip[] | null; // null = trip-service did not answer
};

// Which event pages should be built during "npm run build"?
export const getStaticPaths: GetStaticPaths = async () => {
  let events: EventDetails[] = [];
  try {
    events = await serverFetch("/api/events");
  } catch {
    // The API is down during the build: build no pages now
  }
  return {
    paths: events.map((event) => ({ params: { id: event._id } })),
    // "blocking": a new event has no page yet, so Next.js builds it on the first visit
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const id = params?.id as string;

  let event: EventDetails;
  try {
    event = await serverFetch(`/api/events/${id}`);
  } catch {
    // Wrong id, or the service is still waking up. Try again after 10 seconds.
    return { props: { event: null, trips: null }, revalidate: 10 };
  }

  // The buses come from Student 6's service. If it is down, we still show the event.
  let trips: Trip[] | null = null;
  try {
    const result = await serverFetch(`/api/events/${id}/trips`);
    trips = result.trips;
  } catch {
    trips = null;
  }

  return { props: { event, trips }, revalidate: 60 };
};

// Writes one part of a date, for example only the day.
// A fixed time zone, so the server and the browser print the same text.
function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date).toLocaleString("en-GB", {
    ...options,
    timeZone: "Africa/Cairo",
  });
}

export default function EventPage({ event, trips }: Props) {
  if (!event) {
    return (
      <main className={styles.page}>
        <header className={styles.band}>
          <div className={styles.container}>
            <h1 className={styles.title}>We could not load this event</h1>
          </div>
        </header>
        <div className={styles.container}>
          <p className={styles.empty}>
            Check the link, or refresh the page in a few seconds. You can also{" "}
            <Link href="/events/about" className={styles.link}>
              see all events
            </Link>
            .
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.band}>
        <div className={styles.container}>
          <h1 className={styles.title}>{event.title}</h1>
        </div>
      </header>

      <div className={styles.container}>
        <section className={`${styles.ticket} ${styles.onBand}`}>
          <div className={styles.ticketMain}>
            <h2 className={styles.ticketTitle}>{event.location}</h2>
            {event.description && (
              <p className={styles.ticketText}>{event.description}</p>
            )}
            <Link href={`/events/live/${event._id}`} className={styles.button}>
              Live tickets
            </Link>
          </div>
          <div className={styles.stub}>
            <p className={styles.day}>{datePart(event.date, { day: "numeric" })}</p>
            <p className={styles.month}>
              {datePart(event.date, { month: "long", year: "numeric" })}
            </p>
            <p>
              {datePart(event.date, {
                weekday: "long",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </section>

        <h2 className={styles.heading}>Buses to this event</h2>
        {trips === null && <p>Bus information is not available right now.</p>}
        {trips?.length === 0 && <p>No buses yet.</p>}
        <ul>
          {trips?.map((trip) => (
            <li key={trip._id} className={styles.bus}>
              <span className={styles.busTime}>
                {datePart(trip.departureTime, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span>{trip.routeName ?? "Bus"}</span>
              <span>
                {datePart(trip.departureTime, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
