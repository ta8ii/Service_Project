// RENDERING METHOD: ISR (Incremental Static Regeneration)
// The page is built once and is fast like SSG, but "revalidate: 60" lets Next.js rebuild it
// in the background when it is older than 60 seconds. Good for a book page:
// the number of copies changes sometimes, but not every second.
import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { AlertIcon, ArrowLeftIcon, ArrowRightIcon } from "@/components/Icons";
import { LibraryIcon } from "@/components/SectionIcons";
import { API_URL, serverFetch } from "@/lib/api";

type Book = {
  _id: string;
  title: string;
  author: string;
  courseId?: string;
  totalCopies: number;
  availableCopies: number;
};
type Props = { book: Book | null };

// Which book pages should be built during "npm run build"?
export const getStaticPaths: GetStaticPaths = async () => {
  let books: Book[] = [];
  try {
    books = await serverFetch("/api/books");
  } catch {
    // The API is down during the build: build no pages now
  }
  return {
    paths: books.map((book) => ({ params: { id: book._id } })),
    // "blocking": a new book has no page yet, so Next.js builds it on the first visit
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  try {
    const book: Book = await serverFetch(`/api/books/${params?.id as string}`);
    return {
      props: {
        // Keep only the fields that the page shows (no undefined values: Next.js cannot send them)
        book: {
          _id: book._id,
          title: book.title,
          author: book.author,
          ...(book.courseId ? { courseId: book.courseId } : {}),
          totalCopies: book.totalCopies,
          availableCopies: book.availableCopies,
        },
      },
      revalidate: 60,
    };
  } catch {
    // Wrong id, or the service is still waking up. Try again after 10 seconds.
    return { props: { book: null }, revalidate: 10 };
  }
};

export default function BookPage({ book }: Props) {
  if (!book) {
    return (
      <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6">
        <Head>
          <title>Book not found · Campus Hub</title>
        </Head>
        <div className="card empty">
          <span className="empty-icon">
            <AlertIcon size={26} />
          </span>
          <h2>We could not load this book.</h2>
          <p>Check the link, or refresh the page in a few seconds.</p>
          <Link href="/library/about" className="btn btn-primary">
            Back to the library
          </Link>
        </div>
      </div>
    );
  }

  const free = book.availableCopies > 0;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6">
      <Head>
        <title>{`${book.title} · Campus Hub`}</title>
      </Head>

      <Link href="/library/about" className="mb-6 inline-flex items-center gap-1 text-sm text-muted no-underline hover:text-ink">
        <ArrowLeftIcon size={16} /> Library
      </Link>

      <section className="card flex max-w-2xl flex-col gap-5 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <LibraryIcon size={28} />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight text-ink">{book.title}</h1>
            <p className="text-muted">by {book.author}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className={`badge badge-dot ${free ? "badge-success" : "badge-danger"}`}>
            {free ? "Available" : "All copies are borrowed"}
          </span>
          <span className="text-sm text-muted">
            {book.availableCopies} of {book.totalCopies} {book.totalCopies === 1 ? "copy" : "copies"} available
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href={`/library/wait/${book._id}`} className="btn btn-primary">
            {free ? "Borrow this book" : "Borrow or wait for a copy"} <ArrowRightIcon size={18} />
          </Link>
          {book.courseId && (
            // The reading list of the course comes from the books API (GET /api/books/course/:courseId)
            <a href={`${API_URL}/api/books/course/${book.courseId}`} className="btn btn-secondary">
              Course reading list
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
