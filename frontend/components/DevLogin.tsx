// LOCAL TEST LOGIN (moved here from pages/login.tsx, same behaviour).
// It is shown only when NODE_ENV is "development" (see pages/login.tsx) and only when
// the user opens it and presses the button. It never runs by itself, and the API route it
// calls (/api/dev-login) answers 404 in production or when DEV_JWT_SECRET is empty.
import { useRouter } from "next/router";
import { useState } from "react";
import { saveToken } from "@/lib/auth";
import { AlertIcon } from "./Icons";
import { safeNext } from "./AuthForm";
import styles from "./Auth.module.css";

const ROLES = ["student", "admin"] as const;

export default function DevLogin() {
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
      await router.push(safeNext(router.query.next, "/cafeteria/checkout"));
    } catch {
      setMessage("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <details className={styles.dev}>
      <summary>Local test login (development only)</summary>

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
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>

        <div className="field">
          <span className="field-label" id="dev-role-label">
            Role
          </span>
          <div className={styles.segmented} role="group" aria-labelledby="dev-role-label">
            {ROLES.map((option) => (
              <button key={option} type="button" aria-pressed={role === option} onClick={() => setRole(option)}>
                {option}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field-label">User id</span>
          <input
            className="input"
            value={sub}
            onChange={(e) => setSub(e.target.value)}
            spellCheck={false}
            style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }}
          />
          <span className="field-hint">24 hex characters. Same id = same orders. Needs DEV_JWT_SECRET in .env.local.</span>
        </label>

        <button className="btn btn-secondary btn-block" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          {loading ? "Logging in..." : "Use test login"}
        </button>
      </form>
    </details>
  );
}
