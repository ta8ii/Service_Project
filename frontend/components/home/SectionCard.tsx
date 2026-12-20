// One card of the home page. Styled with Tailwind (see styles/tailwind.css).
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/Icons";

type Props = {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
  // Tailwind classes for the icon tile, so every section has its own color
  tone: string;
};

export default function SectionCard({ href, title, description, icon, tone }: Props) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col gap-5 overflow-hidden rounded-card border border-line bg-surface p-6 no-underline shadow-card transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-card-hover"
    >
      <span className={`grid h-13 w-13 place-items-center rounded-2xl ${tone} transition duration-300 group-hover:scale-110`}>
        {icon}
      </span>
      <span className="flex flex-col gap-1.5">
        <span className="text-lg font-bold tracking-tight text-ink">{title}</span>
        <span className="text-sm leading-relaxed text-muted">{description}</span>
      </span>
      <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
        Open {title.toLowerCase()}
        <ArrowRightIcon size={16} className="transition duration-300 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
