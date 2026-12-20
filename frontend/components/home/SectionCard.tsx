// One card of the home page. Styled with Tailwind (see styles/tailwind.css).
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
};

export default function SectionCard({ href, title, description, icon }: Props) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-4 rounded-card border border-line bg-surface p-6 no-underline shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card-hover"
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">{icon}</span>
      <span className="flex flex-col gap-1">
        <span className="text-lg font-semibold tracking-tight text-ink group-hover:text-accent-hover">{title}</span>
        <span className="text-sm leading-relaxed text-muted">{description}</span>
      </span>
    </Link>
  );
}
