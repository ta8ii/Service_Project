// RENDERING METHOD: SSR (Server-Side Rendering)
// getServerSideProps runs on the server for EVERY request.
// Good here, because the page is private and different for each student.
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { AlertIcon, ArrowRightIcon } from "@/components/Icons";
import { LibraryIcon } from "@/components/SectionIcons";
import { apiFetch, serverFetch } from "@/lib/api";
import { getTokenFromReq } from "@/lib/auth";

type Borrowing = {
  _id: string;
  bookId: string;
  bookTitle?: string;
  status: "borrowed" | "returned";
  borrowedAt: string;
  returnedAt?: string;
};
type Props = { borrowings: Borrowing[]; error: string | null };

export const getServerSideProps: GetServerSideProps<Props> = async ({ req }) => {
  // The login token is saved in a cookie, and the browser sends cookies to the server
  const token = getTokenFromReq(req);

  // Not logged in -> go to the login page, then come back here
  if (!token) {
    return { redirect: { destination: "/login?next=/library/my", permanent: false } };
  }

  try {
    const borrowings = await serverFetch("/api/borrowings/me", token);
    return { props: { borrowings, error: null } };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return { props: { borrowings: [], error: message } };
  }
};

const dateText = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function MyBorrowingsPage({ borrowings: initial, error }: Props) {
  const [borrowings, setBorrowings] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);

  async function giveBack(id: string) {
    setReturnError(null);
    setBusyId(id);
    try {
      const updated: Borrowing = await apiFetch(`/api/borrowings/${id}/return`, { method: "PATCH" });
      setBorrowings((list) => list.map((item) => (item._id === id ? { ...item, ...updated } : item)));
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6">
      <Head>
        <title>My borrowings · Campus Hub</title>
      </Head>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-ink">My borrowings</h1>
          <p className="text-muted">Give a book back when you are done, so the next student can borrow it.</p>
        </div>
        <Link href="/library/about" className="btn btn-primary">
          Find books <ArrowRightIcon size={18} />
        </Link>
      </div>

      {(error || returnError) && (
        <div className="alert alert-error mb-5" role="alert">
          <AlertIcon size={18} />
          <span>
            {error ?? returnError}.{" "}
            {error && (
              <Link href="/login?next=/library/my" className="font-semibold text-accent-hover">
                Log in again
              </Link>
            )}
          </span>
        </div>
      )}

      {!error && borrowings.length === 0 && (
        <div className="card empty">
          <span className="empty-icon">
            <LibraryIcon size={26} />
          </span>
          <h2>You have not borrowed any book yet.</h2>
          <p>When you borrow a book, it shows up here.</p>
          <Link href="/library/about" className="btn btn-primary">
            See the books
          </Link>
        </div>
      )}

      {borrowings.length > 0 && (
        <ul className="flex flex-col gap-3">
          {borrowings.map((item) => (
            <li key={item._id} className="card flex flex-wrap items-center gap-4 p-4 sm:p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <LibraryIcon size={22} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link href={`/library/books/${item.bookId}`} className="truncate text-base font-semibold text-ink no-underline hover:text-accent-hover">
                  {item.bookTitle ?? "Book"}
                </Link>
                <span className="text-sm text-muted">
                  Borrowed on {dateText(item.borrowedAt)}
                  {item.returnedAt ? ` · Returned on ${dateText(item.returnedAt)}` : ""}
                </span>
              </div>
              <span className={`badge badge-dot ${item.status === "borrowed" ? "badge-warning" : "badge-success"}`}>
                {item.status === "borrowed" ? "Borrowed" : "Returned"}
              </span>
              {item.status === "borrowed" && (
                <button className="btn btn-secondary" onClick={() => giveBack(item._id)} disabled={busyId === item._id}>
                  {busyId === item._id && <span className="spinner" />}
                  Return
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
