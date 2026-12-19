// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs for EVERY request, because the page is different for each student.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { AlertIcon, ArrowRightIcon, BookIcon } from "@/components/Icons";
import { apiFetch, serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";
import styles from "../events/events.module.css";

type Enrollment = { _id: string; courseId: string; courseTitle?: string };
type Props = { enrollments: Enrollment[]; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  const token = getTokenFromReq(req);

  // Not logged in -> go to the login page, then come back here
  if (!token) {
    return { redirect: { destination: "/login?next=/courses/my", permanent: false } };
  }

  try {
    const enrollments = await serverFetch("/api/enrollments/me", token);
    return { props: { enrollments, error: null } };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return { props: { enrollments: [], error: message } };
  }
};

export default function MyCoursesPage({ enrollments, error }: Props) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function unenroll(id: string) {
    setBusyId(id);
    setMessage("");
    try {
      await apiFetch(`/api/enrollments/${id}`, { method: "DELETE" });
      await router.replace(router.asPath); // runs getServerSideProps again
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not unenroll");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>My courses · Campus Hub</title>
      </Head>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BookIcon size={16} /> Enrollments
          </span>
          <h1 className={styles.pageTitle}>My courses</h1>
          <p className={styles.pageSubtitle}>The courses you are enrolled in.</p>
        </div>
        <Link href="/courses/about" className="btn btn-primary">
          Find courses <ArrowRightIcon size={18} />
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>
            {error}.{" "}
            <Link href="/login?next=/courses/my" className={styles.link}>
              Log in again
            </Link>
          </span>
        </div>
      )}
      {message && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>{message}</span>
        </div>
      )}

      {!error && enrollments.length === 0 && (
        <div className="card empty fade-in">
          <span className="empty-icon">
            <BookIcon size={26} />
          </span>
          <h2>You are not enrolled in any course yet.</h2>
          <p>When you enroll in a course, it shows up here.</p>
          <Link href="/courses/about" className="btn btn-primary">
            See the courses
          </Link>
        </div>
      )}

      {enrollments.length > 0 && (
        <ul className={`${styles.ticketList} fade-in`}>
          {enrollments.map((enrollment) => (
            <li key={enrollment._id} className={`card ${styles.ticketCard}`}>
              <span className={styles.iconTile}>
                <BookIcon />
              </span>
              <div className={styles.ticketInfo}>
                <h2 className={styles.ticketTitle}>{enrollment.courseTitle ?? "Course"}</h2>
                <Link href={`/courses/${enrollment.courseId}`} className={styles.link}>
                  Course details
                </Link>
              </div>
              <div className={styles.ticketSide}>
                <button
                  className="btn btn-secondary"
                  onClick={() => unenroll(enrollment._id)}
                  disabled={busyId !== null}
                >
                  {busyId === enrollment._id ? "Unenrolling..." : "Unenroll"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
