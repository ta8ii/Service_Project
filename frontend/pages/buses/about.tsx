import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";

import {
  BusIcon,
  MapPinIcon,
  ArrowRightIcon,
} from "@/components/Icons";

import { serverFetch } from "@/lib/api";
import styles from "./buses.module.css";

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

type Props = {
  routes: Route[];
};

// SSG: Fetch routes when the page is generated.
export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    const routes = await serverFetch("/api/routes");

    return {
      props: { routes },
    };
  } catch {
    return {
      props: { routes: [] },
    };
  }
};

export default function AboutBusesPage({ routes }: Props) {
  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Campus Buses | Campus Hub</title>
      </Head>

      <section className={styles.hero}>
        <span className={styles.eyebrow}>
          <BusIcon size={18} />
          Campus transportation
        </span>

        <h1 className={styles.heroTitle}>
          Your journey to campus, <em>made easier.</em>
        </h1>

        <p className={styles.heroText}>
          Explore campus bus routes, reserve your seat,
          and track your bus in real time.
        </p>

        <div className={styles.actions}>
          <a href="#routes" className="btn btn-primary btn-lg">
            Explore routes
            <ArrowRightIcon size={18} />
          </a>

          <Link
            href="/buses/my-trips"
            className="btn btn-secondary btn-lg"
          >
            My trips
          </Link>
        </div>
      </section>

      <section className={`card ${styles.stepsCard}`}>
        <h2 className={styles.sectionTitle}>
          How it works
        </h2>

        <div className={styles.stepList}>
          <div>
            <span className={styles.stepNumber}>1</span>
            <h3>Choose your route</h3>
            <p>Find a route with a convenient stop.</p>
          </div>

          <div>
            <span className={styles.stepNumber}>2</span>
            <h3>Book your seat</h3>
            <p>Select an available trip and reserve a seat.</p>
          </div>

          <div>
            <span className={styles.stepNumber}>3</span>
            <h3>Track your bus</h3>
            <p>Follow your journey with live location updates.</p>
          </div>
        </div>
      </section>

      <section id="routes">
        <div className={styles.sectionHead}>
          <div>
            <h2 className={styles.sectionTitle}>
              Available routes
            </h2>

            <p className={styles.pageSubtitle}>
              Find the right route for your campus journey.
            </p>
          </div>
        </div>

        {routes.length === 0 ? (
          <div className="card empty">
            <BusIcon size={36} />
            <h3>No routes available</h3>
            <p>Campus bus routes will appear here.</p>
          </div>
        ) : (
          <div className={styles.routeGrid}>
            {routes.map((route) => (
              <article
                key={route._id}
                className={`card ${styles.routeCard}`}
              >
                <div className={styles.iconTile}>
                  <BusIcon size={24} />
                </div>

                <div className={styles.routeBody}>
                  <h3 className={styles.routeTitle}>
                    {route.name}
                  </h3>

                  <p className={styles.meta}>
                    <MapPinIcon size={16} />
                    {route.stops[0]?.name}
                    {" → "}
                    {route.stops[route.stops.length - 1]?.name}
                  </p>

                  <p className={styles.meta}>
                    {route.stops.length} stops
                  </p>
                </div>

                <Link
                  href={`/buses/routes/${route._id}`}
                  className={styles.cardLink}
                >
                  View route
                  <ArrowRightIcon size={18} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}