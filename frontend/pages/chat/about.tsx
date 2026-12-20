// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
// The page never changes until the next build. Good here, because the explanation is fixed text.
import type { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { ArrowRightIcon, UsersIcon } from "@/components/Icons";
import styles from "./chat.module.css";

type Props = { steps: string[] };

export const getStaticProps: GetStaticProps<Props> = async () => {
  return {
    props: {
      steps: [
        "Enroll in a course. You join its study group automatically.",
        "Each course has exactly one group, with the students who enrolled.",
        'Open "My groups" and choose a group.',
        "Chat live with the other students of the course.",
      ],
    },
  };
};

export default function AboutChatPage({ steps }: Props) {
  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Study groups · Campus Hub</title>
      </Head>

      <div className={`card ${styles.panel} ${styles.narrow} fade-in`}>
        <span className={styles.eyebrow}>
          <UsersIcon size={16} /> Study groups
        </span>
        <h1 className={styles.title}>Study with your classmates</h1>
        <p className={styles.subtitle}>
          When you enroll in a course, you join its study group automatically. Talk with the other students in real time.
        </p>

        <ol className={styles.steps}>
          {steps.map((step, index) => (
            <li key={step}>
              <span className={styles.stepNumber}>{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className={styles.actions}>
          <Link href="/chat/my-groups" className="btn btn-primary btn-lg">
            My groups <ArrowRightIcon size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
