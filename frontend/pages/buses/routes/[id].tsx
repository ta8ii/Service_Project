import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";

import {
  ArrowLeftIcon,
  BusIcon,
  ClockIcon,
  MapPinIcon,
  UsersIcon,
} from "@/components/Icons";

import { apiFetch, serverFetch } from "@/lib/api";
import { getToken, readUser } from "@/lib/auth";
import styles from "../buses.module.css";

type Stop = {
  name: string;
  lat: number;
  lng: number;
};

type Route = {
  _id: string;
  name: string;
  stops: Stop[];
};

type Trip = {
  _id: string;
  routeId: string;
  departureTime: string;
  seats: number;
  bookedBy: string[];
  status: string;
};

type Props = {
  route: Route | null;
};

// ISR: Generate route pages at build time.
export const getStaticPaths: GetStaticPaths = async () => {
  try {
    const routes: Route[] = await serverFetch("/api/routes");

    return {
      paths: routes.map((route) => ({
        params: { id: route._id },
      })),
      fallback: "blocking",
    };
  } catch {
    return {
      paths: [],
      fallback: "blocking",
    };
  }
};

// Regenerate route details after 60 seconds.
export const getStaticProps: GetStaticProps<Props> = async ({
  params,
}) => {
  const id = params?.id;

  if (typeof id !== "string" || !/^[a-fA-F0-9]{24}$/.test(id)) {
    return { notFound: true };
  }

  try {
    const route = await serverFetch(`/api/routes/${id}`);

    return {
      props: { route },
      revalidate: 60,
    };
  } catch {
    return {
      props: { route: null },
      revalidate: 60,
    };
  }
};

export default function RouteDetailsPage({ route }: Props) {
  const router = useRouter();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [userId, setUserId] = useState("");

  // Load available trips in the browser.
  useEffect(() => {
    setUserId(readUser(getToken())?.sub ?? "");

    if (!route) return;

    let active = true;

    async function loadTrips() {
      setLoading(true);
      setError("");
      setMessage("");

      try {
        const data: Trip[] = await apiFetch("/api/trips");

        if (active) {
          setTrips(
            data.filter((trip) => trip.routeId === route?._id)
          );
        }
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not load trips"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTrips();

    return () => {
      active = false;
    };
  }, [route]);

  // Reserve a seat.
  async function bookTrip(id: string) {
    if (!getToken()) {
      router.push(
        `/login?next=${encodeURIComponent(router.asPath)}`
      );
      return;
    }

    setBooking(id);
    setError("");
    setMessage("");

    try {
      const updatedTrip: Trip = await apiFetch(
        `/api/trips/${id}/book`,
        { method: "POST" }
      );

      setTrips((previous) =>
        previous.map((trip) =>
          trip._id === id ? updatedTrip : trip
        )
      );

      setMessage("Your seat has been reserved successfully.");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Booking failed"
      );
    } finally {
      setBooking(null);
    }
  }

  if (!route) {
    return (
      <div className={`container ${styles.page}`}>
        <div className="card empty">
          <span className="empty-icon">
            <BusIcon size={26} />
          </span>

          <h2>Route unavailable</h2>
          <p>The route could not be loaded.</p>

          <Link
            href="/buses/about"
            className="btn btn-primary"
          >
            Back to routes
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{route.name} | Campus Hub</title>
      </Head>

      <Link href="/buses/about" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> Back to routes
      </Link>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BusIcon size={16} /> Campus transportation
          </span>

          <h1 className={styles.pageTitle}>{route.name}</h1>

          <p className={styles.pageSubtitle}>
            View the route stops and reserve your seat.
          </p>
        </div>

        <Link
          href="/buses/my-trips"
          className="btn btn-secondary"
        >
          My trips
        </Link>
      </div>

      <div className={styles.detail}>
        <section className={`card ${styles.panel} fade-in`}>
          <h2>Route stops</h2>

          <ol className={styles.stopList}>
            {route.stops.map((stop, index) => (
              <li key={index} className={styles.stopItem}>
                <span className={styles.stopMarker}>
                  {index + 1}
                </span>

                <div className={styles.stopInfo}>
                  <strong>{stop.name}</strong>

                  <small>
                    {index === 0
                      ? "Starting point"
                      : index === route.stops.length - 1
                      ? "Destination"
                      : `Stop ${index + 1}`}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <aside className={`card ${styles.panel}`}>
          <h2>Available trips</h2>

          {error && (
            <div className="alert alert-error">
              {error}
            </div>
          )}

          {message && (
            <div className="alert alert-success">
              {message}
            </div>
          )}

          {loading && (
            <div className="alert alert-info">
              <span className="spinner" /> Loading trips...
            </div>
          )}

          {!loading && trips.length === 0 && !error && (
            <p className={styles.pageSubtitle}>
              No trips are scheduled for this route.
            </p>
          )}

          {trips.map((trip) => {
            const remaining = Math.max(
              0,
              trip.seats - trip.bookedBy.length
            );

            const booked =
              !!userId && trip.bookedBy.includes(userId);

            return (
              <div
                key={trip._id}
                className={styles.bookingCard}
              >
                <span className="badge badge-dot badge-cap">
                  {trip.status}
                </span>

                <div className={styles.meta}>
                  <span>
                    <ClockIcon size={16} />

                    {new Date(
                      trip.departureTime
                    ).toLocaleString("en-GB", {
                      timeZone: "Africa/Cairo",
                    })}
                  </span>

                  <span>
                    <UsersIcon size={16} />
                    {remaining} seats available
                  </span>

                  <span>
                    <MapPinIcon size={16} />
                    {route.stops[0]?.name}
                  </span>
                </div>

                <button
                  className="btn btn-primary btn-block"
                  disabled={
                    booking !== null ||
                    booked ||
                    remaining === 0 ||
                    trip.status !== "scheduled"
                  }
                  onClick={() => bookTrip(trip._id)}
                >
                  {booking === trip._id
                    ? "Booking..."
                    : booked
                    ? "Already booked"
                    : trip.status !== "scheduled"
                    ? "Trip unavailable"
                    : remaining === 0
                    ? "Bus is full"
                    : "Book seat"}
                </button>

                <Link
                  href={`/buses/track/${trip._id}`}
                  className="btn btn-secondary btn-block"
                >
                  Track bus
                </Link>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}