// The top of the home page. A logged-in student gets a personal greeting.
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getToken, readUser } from "@/lib/auth";
import { ArrowRightIcon, SparkleIcon } from "@/components/Icons";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function Hero() {
  const token = useSyncExternalStore(
    () => () => {},
    () => getToken(),
    () => null,
  );
  const user = readUser(token);
  const firstName = user?.name.split(" ")[0];

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#e8590c_0%,#f76707_55%,#f59f00_100%)] px-6 py-14 text-white shadow-[0_24px_60px_rgb(232_89_12/0.3)] sm:px-12 sm:py-20">
      {/* soft shapes in the background */}
      <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/15 blur-2xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-10 h-64 w-64 rounded-full bg-yellow-200/30 blur-3xl" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.14)_1px,transparent_1px)] [background-size:22px_22px]"
      />

      <div className="relative max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide backdrop-blur">
          <SparkleIcon size={14} />
          {user ? `${greeting()}, ${firstName}` : "Your campus, one app"}
        </span>

        <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl">
          {user ? "What's on your plan today?" : "Everything on campus, in one place"}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
          Enroll in courses, order your lunch ahead, borrow books, book event tickets, chat with your groups and follow
          the campus bus live.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          {user ? (
            <>
              <Link
                href="/courses/my"
                className="inline-flex min-h-[50px] items-center gap-2 rounded-[10px] bg-white px-6 text-[15px] font-bold text-[#c94d0a] no-underline shadow-lg transition hover:-translate-y-0.5"
              >
                My courses <ArrowRightIcon size={18} />
              </Link>
              <Link
                href="/profile"
                className="inline-flex min-h-[50px] items-center rounded-[10px] border border-white/40 bg-white/10 px-6 text-[15px] font-bold text-white no-underline backdrop-blur transition hover:bg-white/20"
              >
                View my profile
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="inline-flex min-h-[50px] items-center gap-2 rounded-[10px] bg-white px-6 text-[15px] font-bold text-[#c94d0a] no-underline shadow-lg transition hover:-translate-y-0.5"
              >
                Create your account <ArrowRightIcon size={18} />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[50px] items-center rounded-[10px] border border-white/40 bg-white/10 px-6 text-[15px] font-bold text-white no-underline backdrop-blur transition hover:bg-white/20"
              >
                I already have one
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
