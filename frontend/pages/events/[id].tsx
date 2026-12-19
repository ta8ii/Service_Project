// RENDERING METHOD: ISR (Incremental Static Regeneration)
// The page is static and fast like SSG, but "revalidate: 60" lets Next.js rebuild it
// in the background when it is older than 60 seconds. Good for event details,
// because they change sometimes, but not every second.
import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import DateTile, { datePart } from "@/components/DateTile";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BusIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  TicketIcon,
} from "@/components/Icons";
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

export default function EventPage({ event, trips }: Props) {
  if (!event) {
    return (
      <div className={`container ${styles.page}`}>
        <Head>
          <title>Event not found · Campus Hub</title>
        </Head>
        <div className="card empty">
          <span className="empty-icon">
            <AlertIcon size={26} />
          </span>
          <h2>We could not load this event.</h2>
          <p>Check the link, or refresh the page in a few seconds.</p>
          <Link href="/events/about" className="btn btn-primary">
            See all events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`${event.title} · Campus Hub`}</title>
      </Head>

      <Link href="/events/about" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> All events
      </Link>

      <div className={`${styles.detail} fade-in`}>
        <section className={`card ${styles.detailMain}`}>
          <div className={styles.detailHead}>
            <DateTile date={event.date} large />
            <div>
              <span className={styles.eyebrow}>
                <CalendarIcon size={16} /> Campus event
              </span>
              <h1 className={styles.detailTitle}>{event.title}</h1>
            </div>
          </div>

          {event.description && <p className={styles.description}>{event.description}</p>}

          <ul className={styles.facts}>
            <li>
              <CalendarIcon size={18} />
              <span>Date</span>
              <strong>{datePart(event.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong>
            </li>
            <li>
              <ClockIcon size={18} />
              <span>Time</span>
              <strong>{datePart(event.date, { hour: "2-digit", minute: "2-digit" })} (Cairo time)</strong>
            </li>
            <li>
              <MapPinIcon size={18} />
              <span>Place</span>
              <strong>{event.location}</strong>
            </li>
          </ul>

          <div className={styles.actions}>
            <Link href={`/events/live/${event._id}`} className="btn btn-primary btn-lg">
              <TicketIcon size={18} /> Live tickets <ArrowRightIcon size={18} />
            </Link>
            <Link href="/events/my-tickets" className="btn btn-secondary btn-lg">
              My tickets
            </Link>
          </div>
        </section>

        <aside className={`card ${styles.side}`}>
          <div className={styles.cardHead}>
            <span className={styles.iconTile}>
              <BusIcon />
            </span>
            <div>
              <h2>Buses to this event</h2>
              <p>From the campus transport service</p>
            </div>
          </div>

          {trips === null && (
            <div className="alert alert-info" style={{ marginTop: 12 }}>
              <AlertIcon size={18} />
              <span>Bus information is not available right now.</span>
            </div>
          )}
          {trips?.length === 0 && <p className={styles.sideNote}>No buses yet.</p>}
          {trips && trips.length > 0 && (
            <ul className={styles.busList}>
              {trips.map((trip) => (
                <li key={trip._id}>
                  <span className={styles.busTime}>
                    {datePart(trip.departureTime, { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className={styles.busInfo}>
                    <span>{trip.routeName ?? "Bus"}</span>
                    <span>{datePart(trip.departureTime, { weekday: "long", day: "numeric", month: "long" })}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
