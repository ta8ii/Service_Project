// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
// The HTML never changes until the next build. Good here, because the rules rarely change.
import type { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import DateTile, { datePart } from "@/components/DateTile";
import { ArrowRightIcon, CalendarIcon, ClockIcon, MapPinIcon, TicketIcon } from "@/components/Icons";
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
  'Press "Get ticket". Each student gets one ticket per event.',
  'Find your ticket code in "My tickets".',
  "Show the code at the door, and an admin checks you in.",
];

export default function AboutEventsPage({ events }: Props) {
  return (
    <div className="container">
      <Head>
        <title>Events · Campus Hub</title>
      </Head>

      <section className={`${styles.hero} fade-in`}>
        <div>
          <span className="badge badge-accent badge-dot">Campus events</span>
          <h1 className={styles.heroTitle}>
            Talks, concerts and more, <em>one ticket away.</em>
          </h1>
          <p className={styles.heroText}>
            Activities for all students. Pick an event and get your free ticket.
          </p>
          <div className={styles.actions}>
            <a href="#events" className="btn btn-primary btn-lg">
              See the events <ArrowRightIcon size={18} />
            </a>
            <Link href="/events/my-tickets" className="btn btn-secondary btn-lg">
              My tickets
            </Link>
          </div>
        </div>

        <aside className={`card ${styles.stepsCard}`}>
          <div className={styles.cardHead}>
            <span className={styles.iconTile}>
              <TicketIcon />
            </span>
            <div>
              <h2>How tickets work</h2>
              <p>Four short steps</p>
            </div>
          </div>
          <ol className={styles.stepList}>
            {steps.map((step, index) => (
              <li key={step}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <section id="events">
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Upcoming events</h2>
          <p className={styles.pageSubtitle}>Open an event to see its details and buses.</p>
        </div>

        {events.length === 0 ? (
          <div className="card empty">
            <span className="empty-icon">
              <CalendarIcon size={26} />
            </span>
            <h2>There are no events right now.</h2>
            <p>New events show up here. Check again soon.</p>
          </div>
        ) : (
          <ul className={styles.eventGrid}>
            {events.map((event) => (
              <li key={event._id}>
                <Link href={`/events/${event._id}`} className={`card ${styles.eventCard}`}>
                  <DateTile date={event.date} />
                  <div className={styles.eventBody}>
                    <h3 className={styles.eventTitle}>{event.title}</h3>
                    <div className={styles.meta}>
                      <span>
                        <MapPinIcon size={15} /> {event.location}
                      </span>
                      <span>
                        <ClockIcon size={15} />{" "}
                        {datePart(event.date, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <span className={styles.cardLink}>
                      See details <ArrowRightIcon size={16} />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
