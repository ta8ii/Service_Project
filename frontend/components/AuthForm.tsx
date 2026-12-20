// The real login / register form. It talks to auth-service through the gateway:
//   POST /api/auth/login     { email, password }
//   POST /api/auth/register  { name, email, password }
// and expects { accessToken } in the answer. Nothing is faked: if the call fails, the error is shown.
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { setToken } from "@/lib/auth";
import { AlertIcon, LogoIcon } from "./Icons";
import styles from "./Auth.module.css";

// Only allow going back to a page of this site ("/events/my-tickets"), never "//evil.com"
export function safeNext(next: unknown, fallback = "/") {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      const body = isRegister ? { name: name.trim(), email: email.trim(), password } : { email: email.trim(), password };
      const data = await apiFetch<{ accessToken?: string }>(`/api/auth/${mode}`, { method: "POST", body });
      if (!data || typeof data.accessToken !== "string" || !data.accessToken) {
        throw new Error("The server did not send an access token.");
      }
      setToken(data.accessToken);
      await router.push(safeNext(router.query.next));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  const other = { pathname: isRegister ? "/login" : "/register", query: router.query.next ? { next: router.query.next } : {} };

  return (
    <section className={`card ${styles.card} fade-in`}>
      <div className={styles.head}>
        <span className={styles.logo}>
          <LogoIcon size={24} />
        </span>
        <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p>{isRegister ? "Register to use every Campus Hub service." : "Log in to continue."}</p>
      </div>

      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
          <AlertIcon size={18} />
          <span>{message}</span>
        </div>
      )}

      <form className={styles.form} onSubmit={submit}>
        {isRegister && (
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </label>
        )}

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

        <label className="field">
          <span className="field-label">Password</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={isRegister ? 6 : undefined}
            required
          />
          {isRegister && <span className="field-hint">At least 6 characters.</span>}
        </label>

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          {loading ? "Please wait..." : isRegister ? "Create account" : "Log in"}
        </button>
      </form>

      <p className={styles.switch}>
        {isRegister ? "Already have an account? " : "New here? "}
        <Link href={other}>{isRegister ? "Log in" : "Create an account"}</Link>
      </p>
    </section>
  );
}
