// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs on the server for EVERY request.
// Good here, because the page is private and different for each student.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";
import { AlertIcon, CheckCircleIcon, ClockIcon, PlusIcon, ReceiptIcon } from "@/components/Icons";
import styles from "./cafeteria.module.css";

type Order = {
  _id: string;
  items: { name: string; qty: number }[];
  total: number;
  eventTitle?: string;
  paymentStatus: "pending" | "paid" | "failed";
  createdAt: string;
};
type Props = { orders: Order[]; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  // The login token is saved in a cookie, and the browser sends cookies to the server
  const token = getTokenFromReq(req);

  // Not logged in -> go to the login page
  if (!token) {
    return { redirect: { destination: "/login", permanent: false } };
  }

  try {
    const orders = await serverFetch("/api/orders/me", token);
    return { props: { orders, error: null } };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return { props: { orders: [], error: message } };
  }
};

// A fixed time zone, so the server and the browser print the same text
function formatDate(date: string) {
  return new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
}

export default function MyOrdersPage({ orders, error }: Props) {
  const paid = orders.filter((order) => order.paymentStatus === "paid");
  const spent = paid.reduce((sum, order) => sum + order.total, 0);
  const waiting = orders.filter((order) => order.paymentStatus === "pending").length;

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>My orders · CampusCafé</title>
      </Head>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <ReceiptIcon size={16} /> Order history
          </span>
          <h1 className={styles.pageTitle}>My orders</h1>
          <p className={styles.pageSubtitle}>Every order you placed, newest first.</p>
        </div>
        <Link href="/cafeteria/checkout" className="btn btn-primary">
          <PlusIcon size={18} /> New order
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>{error}</span>
        </div>
      )}

      {!error && orders.length === 0 && (
        <div className="card empty fade-in">
          <span className="empty-icon">
            <ReceiptIcon size={26} />
          </span>
          <h2>You have no orders yet.</h2>
          <p>When you order food, it will show up here with its payment status.</p>
          <Link href="/cafeteria/checkout" className="btn btn-primary">
            Order your first meal
          </Link>
        </div>
      )}

      {orders.length > 0 && (
        <div className="fade-in">
          <section className={styles.stats} aria-label="Summary">
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <ReceiptIcon size={16} /> Total orders
              </span>
              <div className={styles.statValue}>{orders.length}</div>
            </div>
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <CheckCircleIcon size={16} /> Total paid
              </span>
              <div className={styles.statValue}>
                {spent}
                <small>EGP</small>
              </div>
            </div>
            <div className={`card ${styles.stat}`}>
              <span className={styles.statLabel}>
                <ClockIcon size={16} /> Waiting for payment
              </span>
              <div className={styles.statValue}>{waiting}</div>
            </div>
          </section>

          <div className={`card ${styles.tableWrap}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Event</th>
                  <th className={styles.num}>Total</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td data-label="Date" className={styles.dateCell}>
                      {formatDate(order.createdAt)}
                    </td>
                    <td data-label="Items">
                      {order.items.map((item) => `${item.qty} x ${item.name}`).join(", ")}
                    </td>
                    <td data-label="Event" className={order.eventTitle ? undefined : styles.muted}>
                      {order.eventTitle ?? "-"}
                    </td>
                    <td data-label="Total" className={styles.num}>
                      {order.total} EGP
                    </td>
                    <td data-label="Payment">
                      <span className={`badge badge-dot badge-${order.paymentStatus}`}>{order.paymentStatus}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
