// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs on the server for EVERY request.
// Good here, because the page is private and different for each student.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { AlertIcon, ArrowRightIcon, UsersIcon } from "@/components/Icons";
import { serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";
import styles from "./chat.module.css";

type MyGroup = { id: string; courseTitle: string; membersCount: number };
type Props = { groups: MyGroup[]; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  // The login token is saved in a cookie, and the browser sends cookies to the server
  const token = getTokenFromReq(req);

  // Not logged in -> go to the login page, then come back here
  if (!token) {
    return { redirect: { destination: "/login?next=/chat/my-groups", permanent: false } };
  }

  try {
    const groups = await serverFetch("/api/groups/me", token);
    return {
      props: {
        // Keep only what the page shows (no member ids)
        groups: groups.map((group: { _id: string; courseTitle: string; members: string[] }) => ({
          id: group._id,
          courseTitle: group.courseTitle,
          membersCount: group.members.length,
        })),
        error: null,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return { props: { groups: [], error: message } };
  }
};

export default function MyGroupsPage({ groups, error }: Props) {
  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>My groups · Campus Hub</title>
      </Head>

      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>
            <UsersIcon size={16} /> Study groups
          </span>
          <h1 className={styles.title}>My groups</h1>
          <p className={styles.subtitle}>The groups of the courses you are enrolled in.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertIcon size={18} />
          <span>
            {error}. <Link href="/login?next=/chat/my-groups">Log in again</Link>
          </span>
        </div>
      )}

      {!error && groups.length === 0 && (
        <div className="card empty fade-in">
          <span className="empty-icon">
            <UsersIcon size={26} />
          </span>
          <h2>You have no groups yet.</h2>
          <p>You join a group automatically when you enroll in a course.</p>
          <Link href="/chat/about" className="btn btn-primary">
            How groups work
          </Link>
        </div>
      )}

      {groups.length > 0 && (
        <ul className={`${styles.groupGrid} fade-in`}>
          {groups.map((group) => (
            <li key={group.id}>
              <Link href={`/chat/room/${group.id}`} className={`card ${styles.groupCard}`}>
                <h2 className={styles.groupTitle}>{group.courseTitle}</h2>
                <span className="badge badge-accent">
                  {group.membersCount} {group.membersCount === 1 ? "member" : "members"}
                </span>
                <span className={styles.cardLink}>
                  Open chat <ArrowRightIcon size={16} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
