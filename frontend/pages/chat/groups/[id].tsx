// RENDERING METHOD: ISR (Incremental Static Regeneration)
// The page is static and fast like SSG, but "revalidate: 60" lets Next.js rebuild it
// in the background when it is older than 60 seconds. Good here, because the members
// count changes sometimes, but not every second.
import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { AlertIcon, ArrowLeftIcon, ArrowRightIcon, UsersIcon } from "@/components/Icons";
import { serverFetch } from "@/lib/api";
import styles from "../chat.module.css";

type Group = { id: string; courseTitle: string; membersCount: number };
type Props = { group: Group | null };

// Which group pages should be built during "npm run build"?
export const getStaticPaths: GetStaticPaths = async () => {
  let groups: Group[] = [];
  try {
    groups = await serverFetch("/api/groups");
  } catch {
    // The API is down during the build: build no pages now
  }
  return {
    paths: groups.map((group) => ({ params: { id: group.id } })),
    // "blocking": a new group has no page yet, so Next.js builds it on the first visit
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  try {
    const group = await serverFetch(`/api/groups/${params?.id}`);
    return {
      props: {
        group: { id: group.id, courseTitle: group.courseTitle, membersCount: group.membersCount },
      },
      revalidate: 60,
    };
  } catch {
    // Wrong id, or the service is still waking up. Try again after 10 seconds.
    return { props: { group: null }, revalidate: 10 };
  }
};

export default function GroupPage({ group }: Props) {
  if (!group) {
    return (
      <div className={`container ${styles.page}`}>
        <Head>
          <title>Group not found · Campus Hub</title>
        </Head>
        <div className="card empty">
          <span className="empty-icon">
            <AlertIcon size={26} />
          </span>
          <h2>We could not load this group.</h2>
          <p>Check the link, or refresh the page in a few seconds.</p>
          <Link href="/chat/my-groups" className="btn btn-primary">
            My groups
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`${group.courseTitle} · Campus Hub`}</title>
      </Head>

      <Link href="/chat/my-groups" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> My groups
      </Link>

      <div className={`card ${styles.panel} ${styles.narrow} fade-in`}>
        <span className={styles.eyebrow}>
          <UsersIcon size={16} /> Study group
        </span>
        <h1 className={styles.title}>{group.courseTitle}</h1>

        <div className={styles.bigNumber}>
          {group.membersCount}
          <span className={styles.bigLabel}>{group.membersCount === 1 ? "member" : "members"}</span>
        </div>

        <div className={styles.actions}>
          <Link href={`/chat/room/${group.id}`} className="btn btn-primary btn-lg">
            Open chat <ArrowRightIcon size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
