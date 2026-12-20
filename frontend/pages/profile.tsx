// The logged-in student's profile: their details, editing them, and changing the password.
//   GET   /api/auth/me            -> the profile (loaded on the server)
//   PATCH /api/auth/me            -> save the profile, answers { accessToken, user }
//   PATCH /api/auth/me/password   -> { currentPassword, newPassword }
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type FormEvent, type ReactNode } from "react";
import { YEARS } from "@/components/AuthForm";
import {
  AlertIcon,
  BusIcon,
  CalendarIcon,
  CheckCircleIcon,
  EditIcon,
  GraduationIcon,
  IdCardIcon,
  LockIcon,
  MailIcon,
  MealIcon,
  PhoneIcon,
  TicketIcon,
} from "@/components/Icons";
import { initials } from "@/components/Layout";
import { CoursesIcon, LibraryIcon } from "@/components/SectionIcons";
import { apiFetch, serverFetch } from "@/lib/api";
import { getTokenFromReq, setToken } from "@/lib/auth";
import styles from "@/components/Profile.module.css";

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  studentId: string | null;
  faculty: string | null;
  major: string | null;
  year: number | null;
  phone: string | null;
  bio: string | null;
  createdAt: string | null;
};

type Props = { profile: Profile | null; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req, resolvedUrl }) => {
  const token = getTokenFromReq(req);
  const toLogin = { redirect: { destination: `/login?next=${encodeURIComponent(resolvedUrl)}`, permanent: false } };
  if (!token) return toLogin;
  try {
    const profile = await serverFetch<Profile>("/api/auth/me", token);
    return { props: { profile, error: null } };
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 401 || status === 404) return toLogin; // expired token or deleted account
    return { props: { profile: null, error: error instanceof Error ? error.message : "Could not load your profile." } };
  }
};

const SHORTCUTS = [
  { href: "/courses/my", label: "My courses", icon: <CoursesIcon size={20} />, tone: styles.toneIndigo },
  { href: "/cafeteria/orders", label: "My orders", icon: <MealIcon size={20} />, tone: styles.toneOrange },
  { href: "/library/my", label: "My books", icon: <LibraryIcon size={20} />, tone: styles.toneGreen },
  { href: "/events/my-tickets", label: "My tickets", icon: <TicketIcon size={20} />, tone: styles.tonePink },
  { href: "/buses/my-trips", label: "My trips", icon: <BusIcon size={20} />, tone: styles.toneAmber },
];

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function toForm(p: Profile) {
  return {
    name: p.name,
    studentId: p.studentId ?? "",
    faculty: p.faculty ?? "",
    major: p.major ?? "",
    year: p.year ? String(p.year) : "",
    phone: p.phone ?? "",
    bio: p.bio ?? "",
  };
}

// How complete the profile is (a nudge to fill in the student fields)
function completion(p: Profile) {
  const fields = [p.studentId, p.faculty, p.major, p.year, p.phone, p.bio];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
}

export default function ProfilePage({ profile: initial, error }: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState(initial);

  if (!profile) {
    return (
      <div className="container">
        <div className="alert alert-error" role="alert" style={{ marginTop: 40 }}>
          <AlertIcon size={18} />
          <span>{error ?? "Could not load your profile."}</span>
        </div>
      </div>
    );
  }

  const percent = completion(profile);
  const since = formatDate(profile.createdAt);

  return (
    <div className="container">
    <div className={`${styles.page} fade-in`}>
      <Head>
        <title>{`${profile.name} · Campus Hub`}</title>
      </Head>

      {/* ---------- Header ---------- */}
      <section className={styles.header}>
        <div className={styles.cover} />
        <div className={styles.headerBody}>
          <span className={styles.avatar}>{initials(profile.name)}</span>
          <div className={styles.identity}>
            <h1>{profile.name}</h1>
            <p>
              {[profile.major, profile.faculty].filter(Boolean).join(" · ") || "Campus Hub member"}
              {profile.year ? ` · Year ${profile.year}` : ""}
            </p>
            <div className={styles.badges}>
              <span className="badge badge-accent">{profile.role}</span>
              {profile.studentId && <span className="badge">ID {profile.studentId}</span>}
              {since && <span className="badge">Member since {since}</span>}
            </div>
          </div>
        </div>
      </section>

      <div className={styles.grid}>
        <div className={styles.mainCol}>
          <DetailsCard
            profile={profile}
            onSaved={(next, token) => {
              setToken(token); // the name is inside the token, so the navbar must get the new one
              setProfile(next);
              router.replace(router.asPath, undefined, { scroll: false });
            }}
          />
          <PasswordCard />
        </div>

        <aside className={styles.sideCol}>
          <section className={`card ${styles.card}`}>
            <h2 className={styles.cardTitle}>Profile completion</h2>
            <div className={styles.progressHead}>
              <strong>{percent}%</strong>
              <span>{percent === 100 ? "All done, nice!" : "Add your details so services know you."}</span>
            </div>
            <div className={styles.progress}>
              <span style={{ width: `${percent}%` }} />
            </div>
          </section>

          <section className={`card ${styles.card}`}>
            <h2 className={styles.cardTitle}>Quick links</h2>
            <div className={styles.shortcuts}>
              {SHORTCUTS.map((s) => (
                <Link key={s.href} href={s.href} className={styles.shortcut}>
                  <span className={`${styles.shortcutIcon} ${s.tone}`}>{s.icon}</span>
                  {s.label}
                </Link>
              ))}
              <Link href="/events/about" className={styles.shortcut}>
                <span className={`${styles.shortcutIcon} ${styles.toneSky}`}>
                  <CalendarIcon size={20} />
                </span>
                Upcoming events
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: string | number | null }) {
  return (
    <div className={styles.infoRow}>
      <span className={styles.infoIcon}>{icon}</span>
      <span className={styles.infoText}>
        <span className={styles.infoLabel}>{label}</span>
        <span className={value ? styles.infoValue : styles.infoEmpty}>{value || "Not added yet"}</span>
      </span>
    </div>
  );
}

function DetailsCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile, token: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(profile));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  function startEdit() {
    setForm(toForm(profile));
    setMessage(null);
    setEditing(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      // An empty field is sent as "" (or null for the year), which removes it
      const body = {
        name: form.name.trim(),
        studentId: form.studentId.trim(),
        faculty: form.faculty.trim(),
        major: form.major.trim(),
        year: form.year ? Number(form.year) : null,
        phone: form.phone.trim(),
        bio: form.bio.trim(),
      };
      const data = await apiFetch<{ accessToken: string; user: Profile }>("/api/auth/me", { method: "PATCH", body });
      onSaved(data.user, data.accessToken);
      setEditing(false);
      setMessage({ type: "success", text: "Your profile was saved." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Could not save. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`card ${styles.card}`}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Personal details</h2>
        {!editing && (
          <button className="btn btn-secondary" onClick={startEdit}>
            <EditIcon size={16} /> Edit profile
          </button>
        )}
      </div>

      {message && (
        <div className={`alert alert-${message.type}`} role={message.type === "error" ? "alert" : "status"}>
          {message.type === "error" ? <AlertIcon size={18} /> : <CheckCircleIcon size={18} />}
          <span>{message.text}</span>
        </div>
      )}

      {editing ? (
        <form className={styles.form} onSubmit={save}>
          <label className="field">
            <span className="field-label">Full name</span>
            <input className="input" value={form.name} onChange={set("name")} maxLength={80} required />
          </label>
          <div className={styles.row}>
            <label className="field">
              <span className="field-label">Student ID</span>
              <input className="input" value={form.studentId} onChange={set("studentId")} maxLength={30} />
            </label>
            <label className="field">
              <span className="field-label">Academic year</span>
              <select className="input" value={form.year} onChange={set("year")}>
                <option value="">Not set</option>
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
              <input className="input" value={form.faculty} onChange={set("faculty")} maxLength={80} />
            </label>
            <label className="field">
              <span className="field-label">Major</span>
              <input className="input" value={form.major} onChange={set("major")} maxLength={80} />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Phone</span>
            <input className="input" type="tel" value={form.phone} onChange={set("phone")} maxLength={20} />
          </label>
          <label className="field">
            <span className="field-label">About me</span>
            <textarea
              className={`input ${styles.textarea}`}
              value={form.bio}
              onChange={set("bio")}
              maxLength={300}
              rows={3}
              placeholder="A few words about you, your interests or your clubs."
            />
            <span className="field-hint">{form.bio.length}/300</span>
          </label>
          <div className={styles.actions}>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <span className="spinner" />}
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      ) : (
        <>
          {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
          <div className={styles.infoGrid}>
            <InfoRow icon={<MailIcon size={18} />} label="Email" value={profile.email} />
            <InfoRow icon={<PhoneIcon size={18} />} label="Phone" value={profile.phone} />
            <InfoRow icon={<IdCardIcon size={18} />} label="Student ID" value={profile.studentId} />
            <InfoRow icon={<GraduationIcon size={18} />} label="Faculty" value={profile.faculty} />
            <InfoRow icon={<CoursesIcon size={18} />} label="Major" value={profile.major} />
            <InfoRow icon={<CalendarIcon size={18} />} label="Academic year" value={profile.year ? `Year ${profile.year}` : null} />
          </div>
        </>
      )}
    </section>
  );
}

function PasswordCard() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (form.next !== form.confirm) {
      setMessage({ type: "error", text: "The two new passwords are not the same." });
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/auth/me/password", {
        method: "PATCH",
        body: { currentPassword: form.current, newPassword: form.next },
      });
      setForm({ current: "", next: "", confirm: "" });
      setMessage({ type: "success", text: "Your password was changed." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Could not change the password." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`card ${styles.card}`}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>
          <LockIcon size={18} /> Password
        </h2>
      </div>
      {message && (
        <div className={`alert alert-${message.type}`} role={message.type === "error" ? "alert" : "status"}>
          {message.type === "error" ? <AlertIcon size={18} /> : <CheckCircleIcon size={18} />}
          <span>{message.text}</span>
        </div>
      )}
      <form className={styles.form} onSubmit={save}>
        <label className="field">
          <span className="field-label">Current password</span>
          <input
            className="input"
            type="password"
            value={form.current}
            onChange={set("current")}
            autoComplete="current-password"
            required
          />
        </label>
        <div className={styles.row}>
          <label className="field">
            <span className="field-label">New password</span>
            <input
              className="input"
              type="password"
              value={form.next}
              onChange={set("next")}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Confirm new password</span>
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
        </div>
        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner" />}
            {saving ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>
    </section>
  );
}
