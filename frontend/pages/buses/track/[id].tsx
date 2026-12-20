import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

import {
  ArrowLeftIcon,
  BusIcon,
  CheckIcon,
  MapPinIcon,
} from "@/components/Icons";

import { API_URL, apiFetch } from "@/lib/api";
import styles from "../buses.module.css";

type Stop = {
  name: string;
  lat: number;
  lng: number;
};

type Trip = {
  _id: string;
  routeName: string;
  stops: Stop[];
  status: string;
  currentStopIndex: number;
  currentLocation: {
    lat: number;
    lng: number;
  };
};

type TrackingState = {
  tripId: string;
  lat: number;
  lng: number;
  currentStopIndex: number;
  nextStop: string | null;
  status: string;
};

export default function TrackBusPage() {
  const router = useRouter();
  const id = router.query.id;

  const [trip, setTrip] = useState<Trip | null>(null);

  const [location, setLocation] =
    useState<TrackingState | null>(null);

  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // CSR: Load trip data in the browser.
  useEffect(() => {
    if (!router.isReady || typeof id !== "string") return;

    let active = true;

    setTrip(null);
    setLocation(null);
    setConnected(false);
    setLoading(true);
    setError("");

    async function loadTrip() {
      try {
        const data: Trip = await apiFetch(`/api/trips/${id}`);

        if (!active) return;

        setTrip(data);

        setLocation((previous) => previous ?? {
          tripId: data._id,
          lat: data.currentLocation.lat,
          lng: data.currentLocation.lng,
          currentStopIndex: data.currentStopIndex,
          nextStop:
            data.stops[data.currentStopIndex + 1]?.name ?? null,
          status: data.status,
        });
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not load trip"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTrip();

    // Connect through the API Gateway.
    const socket = io(API_URL, {
      path: "/tracking-socket",
      transports: ["websocket"],
      autoConnect: false,
    });

    // Join the room for this trip.
    socket.on("connect", () => {
      if (!active) return;

      setConnected(true);
      socket.emit("watchTrip", { tripId: id });
    });

    // Receive live bus location updates.
    socket.on("busLocation", (data: TrackingState) => {
      if (active && data.tripId === id) {
        setLocation(data);
      }
    });

    socket.on("disconnect", () => {
      if (active) setConnected(false);
    });

    socket.on("connect_error", () => {
      if (active) setConnected(false);
    });

    socket.connect();

    // Disconnect when leaving the page.
    return () => {
      active = false;
      socket.disconnect();
    };
  }, [router.isReady, id]);

  const currentIndex = location?.currentStopIndex ?? 0;

  const totalSegments = Math.max(
    1,
    (trip?.stops.length ?? 1) - 1
  );

  // Calculate progress between stops.
  let segmentProgress = 0;

  if (trip && location && location.status === "moving") {
    const current = trip.stops[currentIndex];
    const next = trip.stops[currentIndex + 1];

    if (current && next) {
      const totalDistance = Math.hypot(
        next.lat - current.lat,
        next.lng - current.lng
      );

      const traveled = Math.hypot(
        location.lat - current.lat,
        location.lng - current.lng
      );

      if (totalDistance > 0) {
        segmentProgress = Math.min(
          1,
          traveled / totalDistance
        );
      }
    }
  }

  const progress =
    location?.status === "finished"
      ? 100
      : Math.min(
          100,
          Math.round(
            ((currentIndex + segmentProgress) /
              totalSegments) * 100
          )
        );

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Live bus tracking | Campus Hub</title>
      </Head>

      <Link
        href="/buses/my-trips"
        className={styles.backLink}
      >
        <ArrowLeftIcon size={16} /> Back to my trips
      </Link>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BusIcon size={16} /> Campus transportation
          </span>

          <h1 className={styles.pageTitle}>
            Live bus tracking
          </h1>

          <p className={styles.pageSubtitle}>
            {trip?.routeName ?? "Follow your bus in real time."}
          </p>
        </div>
      </div>

      {loading && (
        <div className="alert alert-info">
          <span className="spinner" /> Loading trip...
        </div>
      )}

      {error && (
        <div className="alert alert-error">{error}</div>
      )}

      {trip && location && (
        <section className={`card ${styles.board} fade-in`}>

          <div className={styles.boardHead}>
            <h2>Journey progress</h2>

            <span
              className={`badge badge-dot ${
                connected ? "badge-success" : "badge-warning"
              }`}
            >
              {connected ? "Live connection" : "Connecting..."}
            </span>
          </div>

          <div>
            <div className={styles.meterHead}>
              <span>
                {location.status === "finished"
                  ? "Destination reached"
                  : location.status === "scheduled"
                  ? "Waiting for departure"
                  : `Moving to ${location.nextStop ?? "destination"}`}
              </span>

              <strong>{progress}%</strong>
            </div>

            <div
              className={styles.meter}
              role="progressbar"
              aria-label="Journey progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className={styles.meterFill}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <ol className={styles.stopList}>
            {trip.stops.map((stop, index) => {
              const reached =
                index < currentIndex ||
                location.status === "finished";

              const current =
                index === currentIndex &&
                location.status !== "finished";

              return (
                <li key={index} className={styles.stopItem}>
                  <span
                    className={`${styles.stopMarker} ${
                      reached
                        ? styles.stopReached
                        : current
                        ? styles.stopCurrent
                        : ""
                    }`}
                  >
                    {reached ? (
                      <CheckIcon size={18} />
                    ) : current ? (
                      <BusIcon size={20} />
                    ) : (
                      <MapPinIcon size={18} />
                    )}
                  </span>

                  <div className={styles.stopInfo}>
                    <strong>{stop.name}</strong>

                    <small>
                      {reached
                        ? "Reached"
                        : current
                        ? location.status === "scheduled"
                          ? "Waiting for departure"
                          : "Last reached stop"
                        : index === currentIndex + 1
                        ? "Next stop"
                        : "Upcoming"}
                    </small>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className={styles.coordinates}>
            <div className={styles.coordinate}>
              <span>Latitude</span>
              <strong>{location.lat.toFixed(5)}</strong>
            </div>

            <div className={styles.coordinate}>
              <span>Longitude</span>
              <strong>{location.lng.toFixed(5)}</strong>
            </div>
          </div>

          <div className={styles.boardHead}>
            <span className="badge badge-accent badge-cap">
              {location.status}
            </span>

            <span className={styles.pageSubtitle}>
              Next stop: {location.nextStop ?? "None"}
            </span>
          </div>

        </section>
      )}
    </div>
  );
}