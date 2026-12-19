// RENDERING METHOD: SSG (Static Site Generation)
// getStaticProps WITHOUT "revalidate" runs once, during "npm run build".
// The HTML never changes until the next build. Good here, because opening hours rarely change.
import type { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import {
  ArrowRightIcon,
  CardIcon,
  CategoryIcon,
  ClockIcon,
  ReceiptIcon,
  ZapIcon,
} from "@/components/Icons";
import styles from "./cafeteria.module.css";

type OpeningHour = { days: string; hours: string };
type Category = { name: string; description: string };
type Props = { hours: OpeningHour[]; categories: Category[] };

export const getStaticProps: GetStaticProps<Props> = async () => {
  return {
    props: {
      hours: [
        { days: "Sunday to Thursday", hours: "8:00 to 18:00" },
        { days: "Saturday", hours: "10:00 to 15:00" },
        { days: "Friday", hours: "Closed" },
      ],
      // The same 3 categories that menu-service accepts
      categories: [
        { name: "Meals", description: "Koshary, shawarma, falafel and more." },
        { name: "Drinks", description: "Tea, coffee and cold drinks." },
        { name: "Snacks", description: "Something small between lectures." },
      ],
    },
    // no "revalidate" -> pure SSG
  };
};

// "Meals" -> "meal", the category name menu-service uses (for the icon)
const toCategory = (name: string) => name.toLowerCase().replace(/s$/, "");

const FEATURES = [
  { icon: ZapIcon, title: "Order ahead", text: "Pick your food before the lecture ends." },
  { icon: CardIcon, title: "Pay online", text: "Secure payment, confirmed in seconds." },
  { icon: ReceiptIcon, title: "Track orders", text: "See every order and its status in one place." },
];

export default function CafeteriaAboutPage({ hours, categories }: Props) {
  return (
    <div className="container">
      <Head>
        <title>Cafeteria · Campus Hub</title>
      </Head>

      <section className={`${styles.hero} fade-in`}>
        <div>
          <span className="badge badge-accent badge-dot">Campus cafeteria</span>
          <h1 className={styles.heroTitle} style={{ marginTop: 18 }}>
            Good food between lectures, <em>without the line.</em>
          </h1>
          <p className={styles.heroText}>
            Order online, pay, and pick up your food without waiting in line.
          </p>
          <div className={styles.actions}>
            <Link href="/cafeteria/checkout" className="btn btn-primary btn-lg">
              Order now <ArrowRightIcon size={18} />
            </Link>
            <Link href="/cafeteria/orders" className="btn btn-secondary btn-lg">
              My orders
            </Link>
          </div>
        </div>

        <aside className={`card ${styles.hoursCard}`}>
          <div className={styles.cardHead}>
            <span className={styles.iconTile}>
              <ClockIcon />
            </span>
            <div>
              <h2>Opening hours</h2>
              <p>Cairo time</p>
            </div>
          </div>
          <ul className={styles.hoursList}>
            {hours.map((row) => (
              <li key={row.days}>
                <span>{row.days}</span>
                <span className={row.hours === "Closed" ? styles.closed : undefined}>{row.hours}</span>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <section className={styles.features}>
        {FEATURES.map(({ icon: FeatureIcon, title, text }) => (
          <div key={title} className={`card ${styles.feature}`}>
            <span className={styles.iconTile}>
              <FeatureIcon />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </section>

      <section>
        <div className={styles.sectionHead}>
          <div>
            <h2 className={styles.sectionTitle}>What we serve</h2>
            <p className={styles.pageSubtitle}>Fresh every day, at student prices.</p>
          </div>
          <Link href="/cafeteria/checkout" className="btn btn-ghost">
            See the full menu <ArrowRightIcon size={16} />
          </Link>
        </div>

        <div className={styles.categoryGrid}>
          {categories.map((category) => (
            <Link key={category.name} href="/cafeteria/checkout" className={`card ${styles.categoryCard}`}>
              <span className={styles.iconTile}>
                <CategoryIcon category={toCategory(category.name)} />
              </span>
              <h3>{category.name}</h3>
              <p>{category.description}</p>
              <span className={styles.cardLink}>
                Order {category.name.toLowerCase()} <ArrowRightIcon size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
