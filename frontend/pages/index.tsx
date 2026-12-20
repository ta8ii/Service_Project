// Home page: one card for each section of Campus Hub.
import Head from "next/head";
import SectionCard from "@/components/home/SectionCard";
import { BusIcon, CalendarIcon, MealIcon } from "@/components/Icons";
import { ChatIcon, CoursesIcon, LibraryIcon } from "@/components/SectionIcons";

const SECTIONS = [
  { href: "/courses/about", title: "Courses", description: "Browse courses and enroll for the semester.", icon: <CoursesIcon /> },
  { href: "/cafeteria/about", title: "Cafeteria", description: "See the menu and order your meal ahead.", icon: <MealIcon size={24} /> },
  { href: "/library/about", title: "Library", description: "Find books and manage what you borrow.", icon: <LibraryIcon /> },
  { href: "/events/about", title: "Events", description: "Discover campus events and book tickets.", icon: <CalendarIcon size={24} /> },
  { href: "/chat/about", title: "Chat", description: "Talk with your course groups in real time.", icon: <ChatIcon /> },
  { href: "/buses/about", title: "Buses", description: "Check routes and follow campus buses live.", icon: <BusIcon size={24} /> },
];

export default function Home() {
  return (
    <>
      <Head>
        <title>Campus Hub</title>
        <meta name="description" content="Courses, food, books, events, chat and buses in one place." />
      </Head>
      <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 sm:py-16">
        <section className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Everything on campus, in one place</h1>
          <p className="mt-3 text-base text-muted">Pick a section to get started.</p>
        </section>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((section) => (
            <SectionCard key={section.href} {...section} />
          ))}
        </div>
      </div>
    </>
  );
}
