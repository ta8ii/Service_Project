// RENDERING METHOD: CSR (Client-Side Rendering)
// There is no getStaticProps or getServerSideProps: the browser does all the work after the
// page loads. Good here, because the page is live: it asks the server again and again
// (LONG POLLING) until a copy of the book is returned.
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon } from "@/components/Icons";
import { LibraryIcon } from "@/components/SectionIcons";
import { ApiError, apiFetch } from "@/lib/api";

// idle      = nothing happened yet
// waiting   = no copy is free: the long-polling loop is running
// available = a copy was returned: the student can press "Borrow" again
// borrowed  = done
// error     = something failed
type Phase = "idle" | "waiting" | "available" | "borrowed" | "error";

export default function WaitForBookPage() {
  const router = useRouter();
  const bookId = typeof router.query.bookId === "string" ? router.query.bookId : null;

  const [phase, setPhase] = useState<Phase>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; needsLogin: boolean } | null>(null);

  // These two let us stop the loop when the page is left
  const stopped = useRef(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    stopped.current = false;
    return () => {
      stopped.current = true; // the loop checks this after every answer
      request.current?.abort(); // and the request that is open right now is cancelled
    };
  }, []);

  // LONG POLLING LOOP: each call waits (up to 25 seconds) on the server.
  //  - { available: true }  -> a copy is free: stop and show "Available now!"
  //  - { available: false } -> nothing yet: ask again
  async function waitForCopy() {
    setPhase("waiting");
    while (!stopped.current) {
      request.current = new AbortController();
      try {
        const result = await apiFetch<{ available: boolean }>(`/api/borrowings/wait/${bookId}`, {
          signal: request.current.signal,
        });
        if (stopped.current) return;
        if (result.available) {
          setPhase("available");
          return;
        }
      } catch (err) {
        if (stopped.current) return; // the page was left: not an error
        showError(err);
        return;
      }
    }
  }

  async function borrow() {
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/api/borrowings", { method: "POST", body: { bookId } });
      setPhase("borrowed");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setBusy(false);
        waitForCopy(); // "Not available": wait until somebody returns a copy
        return;
      }
      showError(err);
    }
    setBusy(false);
  }

  function showError(err: unknown) {
    setPhase("error");
    setError({
      message: err instanceof Error ? err.message : "Something went wrong",
      needsLogin: err instanceof ApiError && err.status === 401,
    });
  }

  const canBorrow = !!bookId && !busy && phase !== "waiting" && phase !== "borrowed";

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6">
      <Head>
        <title>Borrow a book · Campus Hub</title>
      </Head>

      <Link
        href={bookId ? `/library/books/${bookId}` : "/library/about"}
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted no-underline hover:text-ink"
      >
        <ArrowLeftIcon size={16} /> Book details
      </Link>

      <section className="card flex max-w-xl flex-col gap-5 p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <LibraryIcon size={24} />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Borrow this book</h1>
        </div>

        {phase === "waiting" && (
          <div className="alert alert-info" role="status">
            <span className="spinner" />
            <span>Waiting for a copy... This page updates by itself when a copy is returned.</span>
          </div>
        )}

        {phase === "available" && (
          <div className="alert alert-success" role="status">
            <CheckCircleIcon size={18} />
            <span>Available now! Press Borrow to take it.</span>
          </div>
        )}

        {phase === "borrowed" && (
          <div className="alert alert-success" role="status">
            <CheckCircleIcon size={18} />
            <span>
              You borrowed the book.{" "}
              <Link href="/library/my" className="font-semibold">
                See my borrowings
              </Link>
            </span>
          </div>
        )}

        {phase === "error" && error && (
          <div className="alert alert-error" role="alert">
            <AlertIcon size={18} />
            <span>
              {error.message}.{" "}
              {error.needsLogin && bookId && (
                <Link href={`/login?next=/library/wait/${bookId}`} className="font-semibold">
                  Log in
                </Link>
              )}
            </span>
          </div>
        )}

        <div>
          <button className="btn btn-primary btn-lg" onClick={borrow} disabled={!canBorrow}>
            {busy && <span className="spinner" />}
            Borrow
          </button>
        </div>
      </section>
    </div>
  );
}
