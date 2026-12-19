// RENDERING METHOD: ISR (Incremental Static Regeneration)
// The page is static and fast like SSG, but "revalidate: 60" lets Next.js rebuild it
// in the background when it is older than 60 seconds. Good for a menu item,
// because the admin may change the price, but not every second.
import type { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { serverFetch } from "@/lib/api";
import { ArrowLeftIcon, ArrowRightIcon, CategoryIcon, CheckIcon, SnackIcon } from "@/components/Icons";
import styles from "../cafeteria.module.css";

type MenuItem = {
  _id: string;
  name: string;
  price: number;
  category: "meal" | "drink" | "snack";
  available: boolean;
};
type Props = { item: MenuItem | null };

// Which item pages should be built during "npm run build"?
export const getStaticPaths: GetStaticPaths = async () => {
  let items: MenuItem[] = [];
  try {
    items = await serverFetch("/api/menu");
  } catch {
    // The API is down during the build: build no pages now
  }
  return {
    paths: items.map((item) => ({ params: { id: item._id } })),
    // "blocking": a new item has no page yet, so Next.js builds it on the first visit
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  try {
    const item = await serverFetch(`/api/menu/${params?.id}`);
    return { props: { item }, revalidate: 60 };
  } catch {
    // Wrong id, or the service is still waking up. Try again after 10 seconds.
    return { props: { item: null }, revalidate: 10 };
  }
};

export default function MenuItemPage({ item }: Props) {
  return (
    <div className={`container ${styles.page}`}>
      <Head>
        <title>{`${item ? item.name : "Item not found"} · CampusCafé`}</title>
      </Head>

      <Link href="/cafeteria/checkout" className={styles.backLink}>
        <ArrowLeftIcon size={16} /> Back to the menu
      </Link>

      {item ? (
        <article className={`card ${styles.product} fade-in`}>
          <div className={styles.productVisual}>
            <CategoryIcon category={item.category} />
          </div>

          <div className={styles.productBody}>
            <div className={styles.badges}>
              <span className="badge badge-cap">{item.category}</span>
              {item.available ? (
                <span className="badge badge-success badge-dot">Available now</span>
              ) : (
                <span className="badge badge-danger badge-dot">Not available now</span>
              )}
            </div>

            <h1 className={styles.productTitle}>{item.name}</h1>

            <p className={styles.productPrice}>
              {item.price}
              <small>EGP</small>
            </p>

            <ul className={styles.productFacts}>
              <li>
                <CheckIcon size={18} /> Made fresh at the campus cafeteria
              </li>
              <li>
                <CheckIcon size={18} /> Pay online and pick it up without waiting
              </li>
            </ul>

            <div className={styles.actions}>
              <Link href="/cafeteria/checkout" className="btn btn-primary btn-lg">
                Order it <ArrowRightIcon size={18} />
              </Link>
            </div>
          </div>
        </article>
      ) : (
        <div className="card empty fade-in">
          <span className="empty-icon">
            <SnackIcon size={26} />
          </span>
          <h2>This item does not exist</h2>
          <p>It may have been removed from the menu, or the link is wrong.</p>
          <Link href="/cafeteria/about" className="btn btn-secondary">
            Back to the cafeteria
          </Link>
        </div>
      )}
    </div>
  );
}
