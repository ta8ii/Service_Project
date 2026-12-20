// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
import type { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { ArrowRightIcon, BookIcon } from "@/components/Icons";
import { serverFetch } from "@/lib/api";
import styles from "../events/events.module.css";

type CourseLink = { _id: string; code: string; title: string; instructor: string };
type Props = { courses: CourseLink[] };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    const courses = await serverFetch("/api/courses");
    return {
      props: {
        // Keep only the fields that the page shows
        courses: courses.map((course: CourseLink) => ({
          _id: course._id,
          code: course.code,
          title: course.title,
          instructor: course.instructor,
        })),
      },
    };
  } catch {
    // The API is down during the build: do not crash, show an empty list
    return { props: { courses: [] } };
  }
};

export default function AboutCoursesPage({ courses }: Props) {
  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>Courses · Campus Hub</title>
      </Head>

      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>
            <BookIcon size={16} /> Campus courses
          </span>
          <h1 className={styles.pageTitle}>About our courses</h1>
          <p className={styles.pageSubtitle}>Browse courses, follow free seats live and enroll online.</p>
        </div>
        <Link href="/courses/my" className="btn btn-secondary">
          My courses
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="card empty">
          <span className="empty-icon">
            <BookIcon size={26} />
          </span>
          <h2>There are no courses to show.</h2>
          <p>New courses show up here. Check again soon.</p>
        </div>
      ) : (
        <ul className={styles.eventGrid}>
          {courses.map((course) => (
            <li key={course._id}>
              <Link href={`/courses/${course._id}`} className={`card ${styles.eventCard}`}>
                <span className={styles.iconTile}>
                  <BookIcon />
                </span>
                <div className={styles.eventBody}>
                  <h2 className={styles.eventTitle}>{course.title}</h2>
                  <div className={styles.meta}>
                    <span>{course.code}</span>
                    <span>{course.instructor}</span>
                  </div>
                  <span className={styles.cardLink}>
                    See details <ArrowRightIcon size={16} />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
