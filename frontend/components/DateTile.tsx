// The small calendar page that shows an event's month and day.
import styles from "@/pages/events/events.module.css";

// Writes one part of a date, for example only the day.
// A fixed time zone, so the server and the browser print the same text.
export function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date).toLocaleString("en-GB", {
    ...options,
    timeZone: "Africa/Cairo",
  });
}

export default function DateTile({ date, large = false }: { date: string; large?: boolean }) {
  return (
    <div className={`${styles.dateTile} ${large ? styles.dateTileLarge : ""}`}>
      <span className={styles.dateMonth}>{datePart(date, { month: "short" })}</span>
      <span className={styles.dateDay}>{datePart(date, { day: "numeric" })}</span>
    </div>
  );
}
