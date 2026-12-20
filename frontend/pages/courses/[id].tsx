// RENDERING METHOD: ISR (Incremental Static Regeneration)
// A static page, rebuilt in the background at most every 60 seconds.
import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { AlertIcon, ArrowLeftIcon, ArrowRightIcon, BookIcon, UsersIcon } from "@/components/Icons";
import { serverFetch } from "@/lib/api";
import styles from "../events/events.module.css";

type Course = {
  _id: string;
  code: string;
  title: string;
  instructor: string;
  description?: string;
  capacity: number;
};
type Props = { course: Course | null };

export const getStaticPaths: GetStaticPaths = async () => {
  let courses: Course[] = [];
  try {
    courses = await serverFetch("/api/courses");
  } catch {
    // The API is down during the build: pages are created on the first visit instead
  }
  return {
    paths: courses.map((course) => ({ params: { id: course._id } })),
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  try {
    const course = await serverFetch(`/api/courses/${params?.id}`);
    return { props: { course }, revalidate: 60 };
  } catch {
    // Wrong id, or the service is still waking up. Try again after 10 seconds.
    return { props: { course: null }, revalidate: 10 };
  }
};

export default function CoursePage({ course }: Props) {
  if (!course) {
    return (
      <div className={`container ${styles.page}`}>
        <Head>
          <title>Course not found · Campus Hub</title>
        </Head>
        <div className="card empty">
          <span className="empty-icon">
            <AlertIcon size={26} />
          </span>
          <h2>We could not load this course.</h2>
          <p>Check the link, or refresh the page in a few seconds.</p>
          <Link href="/courses/about" className="btn btn-primary">
            See all courses
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`${course.title} · Campus Hub`}</title>
      </Head>

      <Link href="/courses/about" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> All courses
      </Link>

      <section className={`card ${styles.detailMain} fade-in`}>
        <span className={styles.eyebrow}>
          <BookIcon size={16} /> {course.code}
        </span>
        <h1 className={styles.detailTitle}>{course.title}</h1>

        {course.description && <p className={styles.description}>{course.description}</p>}

        <ul className={styles.facts}>
          <li>
            <BookIcon size={18} />
            <span>Instructor</span>
            <strong>{course.instructor}</strong>
          </li>
          <li>
            <UsersIcon size={18} />
            <span>Capacity</span>
            <strong>{course.capacity} students</strong>
          </li>
        </ul>

        <div className={styles.actions}>
          <Link href={`/courses/live/${course._id}`} className="btn btn-primary btn-lg">
            See live seats and enroll <ArrowRightIcon size={18} />
          </Link>
          <Link href="/courses/my" className="btn btn-secondary btn-lg">
            My courses
          </Link>
        </div>
      </section>
    </div>
  );
}
