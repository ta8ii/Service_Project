// The real login / register form. It talks to auth-service through the gateway:
//   POST /api/auth/login     { email, password }
//   POST /api/auth/register  { name, email, password, studentId?, faculty?, major?, year?, phone? }
// and expects { accessToken } in the answer. Nothing is faked: if the call fails, the error is shown.
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { getUser, setToken } from "@/lib/auth";
import { AlertIcon, CheckIcon, LogoIcon } from "./Icons";
import styles from "./Auth.module.css";

// Only allow going back to a page of this site ("/events/my-tickets"), never "//evil.com"
export function safeNext(next: unknown, fallback = "/") {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export const YEARS = [1, 2, 3, 4, 5, 6, 7];

const PERKS = [
  "Enroll in courses and follow live lectures",
  "Order food ahead and skip the line",
  "Borrow books, book events, chat and track the bus",
];

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
    studentId: "",
    faculty: "",
    major: "",
    year: "",
    phone: "",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  // Already logged in: there is nothing to do here, so go where the student was heading
  useEffect(() => {
    const user = getUser();
    if (router.isReady && user) router.replace(user.role === "admin" ? "/admin" : safeNext(router.query.next, "/profile"));
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (isRegister && form.password !== form.confirm) {
      setMessage("The two passwords are not the same.");
      return;
    }
    setLoading(true);
    try {
      let body: Record<string, unknown> = { email: form.email.trim(), password: form.password };
      if (isRegister) {
        body = { ...body, name: form.name.trim() };
        // Optional student fields: only send what was filled in
        for (const key of ["studentId", "faculty", "major", "phone"] as const) {
          if (form[key].trim()) body[key] = form[key].trim();
        }
        if (form.year) body.year = Number(form.year);
      }
      const data = await apiFetch<{ accessToken?: string }>(`/api/auth/${mode}`, { method: "POST", body });
      if (!data || typeof data.accessToken !== "string" || !data.accessToken) {
        throw new Error("The server did not send an access token.");
      }
      setToken(data.accessToken);
      // The admin only has the dashboard, so it is always the landing page
      const role = getUser()?.role;
      await router.push(role === "admin" ? "/admin" : safeNext(router.query.next, isRegister ? "/profile" : "/"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  const other = { pathname: isRegister ? "/login" : "/register", query: router.query.next ? { next: router.query.next } : {} };

  return (
    <section className={`${styles.shell} ${isRegister ? styles.shellWide : ""} fade-in`}>
      <aside className={styles.brandPanel}>
        <span className={styles.brandLogo}>
          <LogoIcon size={22} />
        </span>
        <h2>{isRegister ? "Join Campus Hub" : "Good to see you again"}</h2>
        <p>One account for every service on campus.</p>
        <ul className={styles.perks}>
          {PERKS.map((perk) => (
            <li key={perk}>
              <span className={styles.perkIcon}>
                <CheckIcon size={14} />
              </span>
              {perk}
            </li>
          ))}
        </ul>
      </aside>

      <div className={styles.formSide}>
        <div className={styles.head}>
          <h1>{isRegister ? "Create your student account" : "Log in"}</h1>
          <p>{isRegister ? "It takes less than a minute." : "Use the email and password of your Campus Hub account."}</p>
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
              <span className="field-label">Full name</span>
              <input className="input" value={form.name} onChange={set("name")} autoComplete="name" maxLength={80} required />
            </label>
          )}

          <label className="field">
            <span className="field-label">Email</span>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={set("email")}
              autoComplete="email"
              placeholder="you@campus.edu"
              required
            />
          </label>

          <div className={isRegister ? styles.row : undefined}>
            <label className="field">
              <span className="field-label">Password</span>
              <input
                className="input"
                type="password"
                value={form.password}
                onChange={set("password")}
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={isRegister ? 6 : undefined}
                required
              />
              {isRegister && <span className="field-hint">At least 6 characters.</span>}
            </label>
            {isRegister && (
              <label className="field">
                <span className="field-label">Confirm password</span>
                <input
                  className="input"
                  type="password"
                  value={form.confirm}
                  onChange={set("confirm")}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </label>
            )}
          </div>

          {isRegister && (
            <fieldset className={styles.group}>
              <legend>
                Student details <span>(optional, you can add them later)</span>
              </legend>
              <div className={styles.row}>
                <label className="field">
                  <span className="field-label">Student ID</span>
                  <input className="input" value={form.studentId} onChange={set("studentId")} maxLength={30} />
                </label>
                <label className="field">
                  <span className="field-label">Academic year</span>
                  <select className="input" value={form.year} onChange={set("year")}>
                    <option value="">Choose</option>
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={styles.row}>
                <label className="field">
                  <span className="field-label">Faculty</span>
                  <input className="input" value={form.faculty} onChange={set("faculty")} placeholder="Engineering" maxLength={80} />
                </label>
                <label className="field">
                  <span className="field-label">Major</span>
                  <input className="input" value={form.major} onChange={set("major")} placeholder="Computer Science" maxLength={80} />
                </label>
              </div>
              <label className="field">
                <span className="field-label">Phone</span>
                <input className="input" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" maxLength={20} />
              </label>
            </fieldset>
          )}

          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? "Please wait..." : isRegister ? "Create account" : "Log in"}
          </button>
        </form>

        <p className={styles.switch}>
          {isRegister ? "Already have an account? " : "New here? "}
          <Link href={other}>{isRegister ? "Log in" : "Create an account"}</Link>
        </p>
      </div>
    </section>
  );
}
