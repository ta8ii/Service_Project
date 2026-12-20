// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
// The page is built once and does not change until the next build.
// Good here, because the library rules rarely change.
import type { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/Icons";
import { LibraryIcon } from "@/components/SectionIcons";
import { serverFetch } from "@/lib/api";

type BookLink = { _id: string; title: string; author: string };
type Props = { total: number | null; books: BookLink[] };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    const books: BookLink[] = await serverFetch("/api/books");
    return {
      props: {
        total: books.length,
        // Keep only the fields that the page shows
        books: books.map((book) => ({ _id: book._id, title: book.title, author: book.author })),
      },
    };
  } catch {
    // The API is down during the build: do not crash, build the page without the numbers
    return { props: { total: null, books: [] } };
  }
};

const RULES = [
  "Log in to borrow a book.",
  "Each time you borrow, you take one copy of the book.",
  'Give the book back from "My borrowings", so the next student can borrow it.',
  "If no copy is free, open the borrow page of the book and wait. It tells you as soon as a copy comes back.",
];

export default function AboutLibraryPage({ total, books }: Props) {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6">
      <Head>
        <title>Library · Campus Hub</title>
      </Head>

      <section className="flex flex-col gap-4">
        <span className="badge badge-accent badge-dot w-fit">Campus library</span>
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Borrow books from the library</h1>
        <p className="max-w-xl text-muted">
          {total === null
            ? "Borrow the books you need for your courses."
            : `${total} ${total === 1 ? "book is" : "books are"} in the library right now.`}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/library/my" className="btn btn-primary btn-lg">
            My borrowings <ArrowRightIcon size={18} />
          </Link>
        </div>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="card flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold text-ink">Library rules</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-muted">
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </section>

        <section className="card flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold text-ink">Books</h2>
          {books.length === 0 ? (
            <p className="text-muted">The book list is not available right now. Please try again later.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
              {books.map((book) => (
                <li key={book._id}>
                  <Link
                    href={`/library/books/${book._id}`}
                    className="flex items-center gap-3 py-3 no-underline hover:text-accent-hover"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                      <LibraryIcon size={18} />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold text-ink">{book.title}</span>
                      <span className="truncate text-sm text-muted">{book.author}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
