// Home page: a hero, one card for each section of Campus Hub, and a short "why" strip.
import Head from "next/head";
import Hero from "@/components/home/Hero";
import SectionCard from "@/components/home/SectionCard";
import { BusIcon, CalendarIcon, MealIcon, ShieldIcon, UsersIcon, ZapIcon } from "@/components/Icons";
import { ChatIcon, CoursesIcon, LibraryIcon } from "@/components/SectionIcons";

const SECTIONS = [
  {
    href: "/courses/about",
    title: "Courses",
    description: "Browse courses and enroll for the semester.",
    icon: <CoursesIcon />,
    tone: "bg-blue-50 text-blue-600",
  },
  {
    href: "/cafeteria/about",
    title: "Cafeteria",
    description: "See the menu and order your meal ahead.",
    icon: <MealIcon size={24} />,
    tone: "bg-orange-50 text-orange-600",
  },
  {
    href: "/library/about",
    title: "Library",
    description: "Find books and manage what you borrow.",
    icon: <LibraryIcon />,
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    href: "/events/about",
    title: "Events",
    description: "Discover campus events and book tickets.",
    icon: <CalendarIcon size={24} />,
    tone: "bg-pink-50 text-pink-600",
  },
  {
    href: "/chat/about",
    title: "Chat",
    description: "Talk with your course groups in real time.",
    icon: <ChatIcon />,
    tone: "bg-sky-50 text-sky-600",
  },
  {
    href: "/buses/about",
    title: "Buses",
    description: "Check routes and follow campus buses live.",
    icon: <BusIcon size={24} />,
    tone: "bg-amber-50 text-amber-600",
  },
];

const FEATURES = [
  { icon: <ZapIcon size={20} />, title: "Live updates", text: "Orders, seats, buses and chats update the moment they change." },
  { icon: <ShieldIcon size={20} />, title: "One secure login", text: "Sign in once and every campus service knows it is you." },
  { icon: <UsersIcon size={20} />, title: "Made for students", text: "Everything you need for the day, without ten different apps." },
];

export default function Home() {
  return (
    <>
      <Head>
        <title>Campus Hub</title>
        <meta name="description" content="Courses, food, books, events, chat and buses in one place." />
      </Head>
      <div className="mx-auto w-full max-w-[1120px] px-4 pt-8 sm:px-6 sm:pt-10">
        <Hero />

        <section className="mt-14 sm:mt-20">
          <div className="mb-8 flex flex-col gap-2 sm:mb-10">
            <span className="text-sm font-bold uppercase tracking-[0.12em] text-accent">Services</span>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Pick a section to get started</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.map((section) => (
              <SectionCard key={section.href} {...section} />
            ))}
          </div>
        </section>

        <section className="mt-14 grid gap-4 rounded-[24px] border border-line bg-surface p-6 shadow-card sm:mt-20 sm:grid-cols-3 sm:p-8">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="flex gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                {feature.icon}
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-ink">{feature.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{feature.text}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
