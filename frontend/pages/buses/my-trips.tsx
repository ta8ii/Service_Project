import Head from "next/head";
import Link from "next/link";
import { GetServerSideProps } from "next";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BusIcon,
  ClockIcon,
  MapPinIcon,
} from "@/components/Icons";

import { serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";
import styles from "./buses.module.css";

type Trip = {
  _id: string;
  routeName: string;
  departureTime: string;
  status: string;
  eventTitle?: string;
};

type Props = {
  trips: Trip[];
  error: string | null;
};

// SSR: Load the student's trips on every request.
export const getServerSideProps: GetServerSideProps<Props> =
  async ({ req, res }) => {
    const token = getTokenFromReq(req);

    res.setHeader("Cache-Control", "private, no-store");

    // Redirect students who are not logged in.
    if (!token) {
      return {
        redirect: {
          destination: "/login?next=/buses/my-trips",
          permanent: false,
        },
      };
    }

    try {
      const trips = await serverFetch(
        "/api/trips/me",
        token
      );

      return {
        props: {
          trips,
          error: null,
        },
      };
    } catch (error) {
      return {
        props: {
          trips: [],
          error:
            error instanceof Error
              ? error.message
              : "Could not load your trips",
        },
      };
    }
  };

export default function MyTripsPage({ trips, error }: Props) {
  const scheduled = trips.filter(
    (trip) => trip.status === "scheduled"
  ).length;

  const completed = trips.filter(
    (trip) => trip.status === "finished"
  ).length;

  function formatDate(date: string) {
    return new Date(date).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Cairo",
    });
  }

  function statusClass(status: string) {
    if (status === "finished") return "badge-success";
    if (status === "moving") return "badge-accent";
    return "badge-warning";
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>My Trips | Campus Hub</title>
      </Head>

      <Link
        href="/buses/about"
        className={styles.backLink}
      >
        <ArrowLeftIcon size={16} />
        Back to buses
      </Link>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BusIcon size={16} />
            Campus transportation
          </span>

          <h1 className={styles.pageTitle}>
            My trips
          </h1>

          <p className={styles.pageSubtitle}>
            View your booked bus trips and track your
            journeys in real time.
          </p>
        </div>

        <Link
          href="/buses/about"
          className="btn btn-primary"
        >
          Explore routes
          <ArrowRightIcon size={18} />
        </Link>
      </div>

      {/* Trip statistics */}

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>
            Total trips
          </span>

          <strong className={styles.statValue}>
            {trips.length}
          </strong>
        </div>

        <div className={styles.stat}>
          <span className={styles.statLabel}>
            Scheduled trips
          </span>

          <strong className={styles.statValue}>
            {scheduled}
          </strong>
        </div>

        <div className={styles.stat}>
          <span className={styles.statLabel}>
            Completed trips
          </span>

          <strong className={styles.statValue}>
            {completed}
          </strong>
        </div>
      </div>

      {/* Error message */}

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {/* Booked trips */}

      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>
            Your booked trips
          </h2>
        </div>

        {!error && trips.length === 0 && (
          <div className="card empty">
            <BusIcon size={40} />

            <h3>No booked trips yet</h3>

            <p>
              Explore available bus routes and book
              your first trip.
            </p>

            <Link
              href="/buses/about"
              className="btn btn-primary"
            >
              Browse routes
            </Link>
          </div>
        )}

        <div className={styles.tripList}>
          {trips.map((trip) => (
            <article
              key={trip._id}
              className={`card ${styles.tripCard}`}
            >
              <div className={styles.iconTile}>
                <BusIcon size={24} />
              </div>

              <div className={styles.tripInfo}>
                <h3 className={styles.tripTitle}>
                  {trip.routeName}
                </h3>

                <p className={styles.meta}>
                  <ClockIcon size={16} />
                  {formatDate(trip.departureTime)}
                </p>

                {trip.eventTitle && (
                  <p className={styles.meta}>
                    <MapPinIcon size={16} />
                    {trip.eventTitle}
                  </p>
                )}
              </div>

              <div className={styles.tripSide}>
                <span
                  className={`badge badge-dot badge-cap ${
                    statusClass(trip.status)
                  }`}
                >
                  {trip.status}
                </span>

                <Link
                  href={`/buses/track/${trip._id}`}
                  className="btn btn-secondary"
                >
                  Track bus
                  <ArrowRightIcon size={16} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}