// LOCAL TEST LOGIN. The real login page comes with auth-service (Student 1).
import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import { saveToken } from "@/lib/auth";
import { AlertIcon, LogoIcon, ShieldIcon } from "@/components/Icons";
import styles from "./cafeteria/cafeteria.module.css";

const ROLES = ["student", "admin"] as const;

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("Test Student");
  const [email, setEmail] = useState("student@campus.test");
  const [role, setRole] = useState<"student" | "admin">("student");
  // The same id as the test orders already in the database, so they show in "My orders"
  const [sub, setSub] = useState("aaaaaaaaaaaaaaaaaaaaaaaa");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub, name, email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.message ?? "Login failed");
        return;
      }
      saveToken(data.token);
      // Go back to the page that sent us here (for example "My tickets"), if any
      const next = router.query.next;
      router.push(typeof next === "string" && next.startsWith("/") ? next : "/cafeteria/checkout");
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.auth}>
      <Head>
        <title>Log in · Campus Hub</title>
      </Head>

      <section className={`card ${styles.authCard} fade-in`}>
        <div className={styles.authHead}>
          <span className={styles.authLogo}>
            <LogoIcon size={24} />
          </span>
          <h1>Welcome back</h1>
          <p>Log in to order food, get event tickets and see your orders.</p>
          <span className="badge badge-warning">
            <ShieldIcon size={14} /> Test login · local only
          </span>
        </div>

        {message && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertIcon size={18} />
            <span>{message}</span>
          </div>
        )}

        <form className={styles.form} onSubmit={login}>
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>

          <label className="field">
            <span className="field-label">Email</span>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <div className="field">
            <span className="field-label" id="role-label">
              Role
            </span>
            <div className={styles.segmented} role="group" aria-labelledby="role-label">
              {ROLES.map((option) => (
                <button key={option} type="button" aria-pressed={role === option} onClick={() => setRole(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>

          <details className={styles.details}>
            <summary>Advanced</summary>
            <label className="field">
              <span className="field-label">User id</span>
              <input
                className="input"
                value={sub}
                onChange={(e) => setSub(e.target.value)}
                spellCheck={false}
                style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }}
              />
              <span className="field-hint">24 hex characters. Same id = same orders.</span>
            </label>
          </details>

          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? "Logging in..." : "Log in"}
          </button>
        </form>
      </section>
    </div>
  );
}
