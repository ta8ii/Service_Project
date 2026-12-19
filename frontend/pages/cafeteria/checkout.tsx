// RENDERING METHOD: CSR (Client-Side Rendering)
// There is no getStaticProps or getServerSideProps. The browser loads the data with useEffect.
//
// REAL-TIME METHOD: Webhooks (on the server)
// After "Pay", the payment company calls order-service's webhook about 3 seconds later.
// The browser cannot receive a webhook, so it asks for the order every 2 seconds
// until the status is no longer "pending".
import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import {
  AlertIcon,
  BagIcon,
  CalendarIcon,
  CategoryIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  ReceiptIcon,
  XCircleIcon,
} from "@/components/Icons";
import styles from "./cafeteria.module.css";

type MenuItem = { _id: string; name: string; price: number; category: string };
type CampusEvent = { _id: string; title: string };
type Order = { _id: string; total: number; paymentStatus: "pending" | "paid" | "failed"; paymentRef?: string };

const CHECK_EVERY_MS = 2000;

const FILTERS = [
  { value: "all", label: "All" },
  { value: "meal", label: "Meals" },
  { value: "drink", label: "Drinks" },
  { value: "snack", label: "Snacks" },
];

export default function CheckoutPage() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({}); // menuItemId -> qty
  const [eventId, setEventId] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false); // a button is waiting for the server
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");

  // Load the menu and the events once, when the page opens
  useEffect(() => {
    apiFetch("/api/menu")
      .then(setMenu)
      .catch(() => setMessage("Could not load the menu."))
      .finally(() => setMenuLoading(false));
    apiFetch("/api/events")
      .then(setEvents)
      .catch(() => setEvents([])); // the event is optional
  }, []);

  // While paying: ask for the order every 2 seconds until the webhook has changed it
  useEffect(() => {
    if (!paying || !order) return;
    let pageIsOpen = true;

    const timer = setInterval(async () => {
      try {
        const fresh: Order = await apiFetch(`/api/orders/${order._id}`);
        if (!pageIsOpen) return; // the user left while we were waiting
        if (fresh.paymentStatus !== "pending") {
          setOrder(fresh);
          setPaying(false); // stops this effect and its timer
        }
      } catch {
        // a network problem: just try again in 2 seconds
      }
    }, CHECK_EVERY_MS);

    // Clean up: stop asking when the user leaves the page
    return () => {
      pageIsOpen = false;
      clearInterval(timer);
    };
  }, [paying, order]);

  function changeQty(id: string, change: 1 | -1) {
    setCart((old) => {
      const qty = (old[id] ?? 0) + change;
      const copy = { ...old };
      if (qty <= 0) delete copy[id];
      else copy[id] = qty;
      return copy;
    });
  }

  // Only to show the user. The server computes the real total from menu-service.
  const total = menu.reduce((sum, item) => sum + item.price * (cart[item._id] ?? 0), 0);
  const lines = Object.entries(cart).map(([menuItemId, qty]) => ({ menuItemId, qty }));
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
  const shownMenu = filter === "all" ? menu : menu.filter((item) => item.category === filter);
  const countFor = (value: string) =>
    value === "all" ? menu.length : menu.filter((item) => item.category === value).length;

  async function placeOrder() {
    if (!getToken()) {
      setMessage("Please log in first.");
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      const created: Order = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({ items: lines, ...(eventId ? { eventId } : {}) }),
      });
      setOrder(created);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not place the order");
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!order) return;
    setMessage("");
    setBusy(true);
    try {
      await apiFetch(`/api/orders/${order._id}/pay`, { method: "POST" });
      setOrder({ ...order, paymentStatus: "pending" });
      setPaying(true); // starts checking every 2 seconds
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the payment");
    } finally {
      setBusy(false);
    }
  }

  function startAgain() {
    setOrder(null);
    setCart({});
    setEventId("");
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Order food · Campus Hub</title>
      </Head>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BagIcon size={16} /> {order ? "Step 2 of 2 · Payment" : "Step 1 of 2 · Your order"}
          </span>
          <h1 className={styles.pageTitle}>{order ? "Complete your payment" : "Order food"}</h1>
          <p className={styles.pageSubtitle}>
            {order ? "Pay now and we start preparing your food." : "Choose your items, then place the order."}
          </p>
        </div>
        <Link href="/cafeteria/orders" className="btn btn-secondary">
          <ReceiptIcon size={18} /> My orders
        </Link>
      </div>

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>
            {message}{" "}
            {message === "Please log in first." && (
              <Link href="/login" style={{ fontWeight: 600 }}>
                Log in
              </Link>
            )}
          </span>
        </div>
      )}

      {/* Step 1: the cart */}
      {!order && (
        <div className={styles.checkout}>
          <section className="card" aria-label="Menu">
            <div className={styles.filters} role="tablist" aria-label="Category">
              {FILTERS.map((option) => (
                <button
                  key={option.value}
                  role="tab"
                  aria-selected={filter === option.value}
                  className={`${styles.chip} ${filter === option.value ? styles.chipActive : ""}`}
                  onClick={() => setFilter(option.value)}
                >
                  {option.label}
                  {!menuLoading && <span className={styles.chipCount}>{countFor(option.value)}</span>}
                </button>
              ))}
            </div>

            {menuLoading && (
              <div style={{ padding: 8 }} aria-label="Loading the menu">
                {[0, 1, 2, 3, 4].map((row) => (
                  <div key={row} className={styles.skeletonRow}>
                    <div className="skeleton" style={{ width: 46, height: 46, borderRadius: 12 }} />
                    <div style={{ flex: 1, display: "grid", gap: 8 }}>
                      <div className="skeleton" style={{ width: "45%", height: 14 }} />
                      <div className="skeleton" style={{ width: "20%", height: 12 }} />
                    </div>
                    <div className="skeleton" style={{ width: 104, height: 38, borderRadius: 999 }} />
                  </div>
                ))}
              </div>
            )}

            {!menuLoading && shownMenu.length === 0 && (
              <div className="empty">
                <span className="empty-icon">
                  <BagIcon size={26} />
                </span>
                <h2>Nothing here right now</h2>
                <p>
                  {menu.length === 0
                    ? "The menu is empty or could not be loaded. Please try again later."
                    : "No items in this category are available now."}
                </p>
              </div>
            )}

            <ul className={styles.menuList}>
              {shownMenu.map((item) => {
                const qty = cart[item._id] ?? 0;
                return (
                  <li key={item._id} className={`${styles.menuRow} ${qty ? styles.menuRowSelected : ""}`}>
                    <span className={styles.itemIcon}>
                      <CategoryIcon category={item.category} />
                    </span>
                    <div className={styles.itemInfo}>
                      <Link href={`/cafeteria/menu/${item._id}`} className={styles.itemName}>
                        {item.name}
                      </Link>
                      <span className={styles.itemMeta}>{item.category}</span>
                    </div>
                    <span className={styles.itemPrice}>{item.price} EGP</span>
                    <span className={styles.stepper}>
                      <button
                        onClick={() => changeQty(item._id, -1)}
                        disabled={!cart[item._id]}
                        aria-label={`Remove one ${item.name}`}
                      >
                        <MinusIcon size={16} />
                      </button>
                      <b aria-live="polite">{qty}</b>
                      <button onClick={() => changeQty(item._id, 1)} aria-label={`Add one ${item.name}`}>
                        <PlusIcon size={16} />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className={`card card-pad ${styles.summary}`} aria-label="Your order">
            <div className={styles.totalRow}>
              <h2>Your order</h2>
              {itemCount > 0 && <span className="badge badge-accent">{itemCount} items</span>}
            </div>

            {lines.length === 0 ? (
              <div className={styles.cartEmpty}>
                <BagIcon size={24} />
                Your cart is empty. Add items with the + button.
              </div>
            ) : (
              <ul className={styles.cartLines}>
                {menu
                  .filter((item) => cart[item._id])
                  .map((item) => (
                    <li key={item._id} className={styles.cartLine}>
                      <span>
                        <span className={styles.cartQty}>{cart[item._id]}×</span>
                        {item.name}
                      </span>
                      <span className={styles.cartPrice}>{item.price * cart[item._id]} EGP</span>
                    </li>
                  ))}
              </ul>
            )}

            <label className="field">
              <span className="field-label">
                <CalendarIcon size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                For an event (optional)
              </span>
              <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                <option value="">No event</option>
                {events.map((event) => (
                  <option key={event._id} value={event._id}>
                    {event.title}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.divider} />

            <div className={styles.totalRow}>
              <span>Total</span>
              <span className={styles.totalValue}>{total} EGP</span>
            </div>

            <button
              className="btn btn-primary btn-lg btn-block"
              onClick={placeOrder}
              disabled={lines.length === 0 || busy}
            >
              {busy ? <span className="spinner" /> : null}
              {busy ? "Placing order..." : "Place order"}
            </button>
            <p className={styles.note}>The final price is checked by the cafeteria when you order.</p>
          </aside>
        </div>
      )}

      {/* Step 2: pay, then wait for the webhook */}
      {order && (
        <section className={`card card-pad ${styles.payment} fade-in`}>
          <div className={styles.paymentHead}>
            <div>
              <p>Order total</p>
              <div className={styles.paymentTotal}>{order.total} EGP</div>
            </div>
            <span className={`badge badge-dot badge-${order.paymentStatus}`}>{order.paymentStatus}</span>
          </div>

          <ol className={styles.steps}>
            <li className={`${styles.step} ${styles.stepDone}`}>
              <span className={styles.stepDot}>
                <CheckIcon size={16} />
              </span>
              <div>
                <h3>Order placed</h3>
                <p>Your order is saved and waiting for payment.</p>
              </div>
            </li>

            <li
              className={`${styles.step} ${
                order.paymentStatus === "paid"
                  ? styles.stepDone
                  : order.paymentStatus === "failed"
                    ? styles.stepFailed
                    : styles.stepActive
              }`}
            >
              <span className={styles.stepDot}>
                {order.paymentStatus === "paid" ? (
                  <CheckIcon size={16} />
                ) : order.paymentStatus === "failed" ? (
                  <XCircleIcon size={16} />
                ) : paying ? (
                  <span className="spinner" style={{ width: 14, height: 14 }} />
                ) : (
                  "2"
                )}
              </span>
              <div>
                <h3>Payment</h3>
                <p>
                  {paying
                    ? "Waiting for the payment company... (checking every 2 seconds)"
                    : order.paymentStatus === "failed"
                      ? "The payment did not go through."
                      : order.paymentStatus === "paid"
                        ? "Payment received."
                        : "Press Pay to send the payment."}
                </p>
              </div>
            </li>

            <li className={`${styles.step} ${order.paymentStatus === "paid" ? styles.stepDone : ""}`}>
              <span className={styles.stepDot}>{order.paymentStatus === "paid" ? <CheckIcon size={16} /> : "3"}</span>
              <div>
                <h3>Preparing your food</h3>
                <p>We start as soon as the payment is confirmed.</p>
              </div>
            </li>
          </ol>

          {order.paymentStatus === "paid" && (
            <div className="alert alert-success" style={{ marginBottom: 20 }}>
              <CheckIcon size={18} />
              <span>
                Paid. Reference: <b>{order.paymentRef}</b>. Your food is being prepared.
              </span>
            </div>
          )}

          {order.paymentStatus === "failed" && (
            <div className="alert alert-error" style={{ marginBottom: 20 }}>
              <AlertIcon size={18} />
              <span>The payment failed (the test company refuses more than 500 EGP).</span>
            </div>
          )}

          <div className={styles.paymentActions}>
            {!paying && order.paymentStatus === "pending" && (
              <button className="btn btn-primary btn-lg" onClick={pay} disabled={busy}>
                {busy && <span className="spinner" />}
                Pay {order.total} EGP
              </button>
            )}

            {paying && (
              <button className="btn btn-primary btn-lg" disabled>
                <span className="spinner" /> Processing payment...
              </button>
            )}

            {order.paymentStatus === "failed" && (
              <button className="btn btn-primary btn-lg" onClick={pay} disabled={busy}>
                {busy && <span className="spinner" />}
                Try again
              </button>
            )}

            {!paying && order.paymentStatus !== "pending" && (
              <button className="btn btn-secondary btn-lg" onClick={startAgain}>
                New order
              </button>
            )}

            {order.paymentStatus === "paid" && (
              <Link href="/cafeteria/orders" className="btn btn-secondary btn-lg">
                View my orders
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
