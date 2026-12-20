// The frame around every page: top navbar (with a mobile menu) and footer.
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type ReactNode } from "react";
import { clearToken, getToken, readUser } from "@/lib/auth";
import { CloseIcon, LogoIcon, LogoutIcon, MenuIcon } from "./Icons";
import styles from "./Layout.module.css";

const LINKS = [
  { href: "/cafeteria/about", label: "Cafeteria" },
  { href: "/cafeteria/checkout", label: "Order food" },
  { href: "/cafeteria/orders", label: "My orders" },
  { href: "/events/about", label: "Events" },
  { href: "/events/my-tickets", label: "My tickets" },
  { href: "/buses/about", label: "Buses" },
  { href: "/buses/my-trips", label: "My trips" },
];

type User = { name: string; email: string; role: string };

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

export default function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Read the cookie after every page change.
  useEffect(() => {
    setUser(readUser(getToken()));
    setMenuOpen(false);
  }, [router.asPath]);

  function logout() {
    clearToken();
    setUser(null);
    router.push("/cafeteria/about");
  }

  // Highlight the active navigation section.
  const isActive = (href: string) =>
    router.pathname === href ||
    (href === "/cafeteria/about" &&
      router.pathname.startsWith("/cafeteria/menu")) ||
    (href === "/events/about" &&
      (router.pathname === "/events/[id]" ||
        router.pathname.startsWith("/events/live"))) ||
    (href === "/buses/about" &&
      router.pathname.startsWith("/buses/routes")) ||
    (href === "/buses/my-trips" &&
      router.pathname.startsWith("/buses/track"));

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`container ${styles.bar}`}>
          <Link href="/cafeteria/about" className={styles.brand}>
            <span className={styles.logo}>
              <LogoIcon size={18} />
            </span>

            <span>
              Campus<span className={styles.brandMuted}>Hub</span>
            </span>
          </Link>

          <nav className={styles.links} aria-label="Main">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.link} ${
                  isActive(link.href) ? styles.active : ""
                }`}
                aria-current={
                  isActive(link.href) ? "page" : undefined
                }
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className={styles.right}>
            {user ? (
              <div className={styles.user}>
                <span className={styles.avatar} aria-hidden="true">
                  {initials(user.name)}
                </span>

                <span className={styles.userText}>
                  <span className={styles.userName}>
                    {user.name}
                  </span>

                  <span className={styles.userRole}>
                    {user.role}
                  </span>
                </span>

                <button
                  className={styles.iconButton}
                  onClick={logout}
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogoutIcon size={18} />
                </button>
              </div>
            ) : (
              <Link href="/login" className="btn btn-primary">
                Log in
              </Link>
            )}

            <button
              className={`${styles.iconButton} ${styles.burger}`}
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className={styles.mobileMenu} aria-label="Mobile">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.mobileLink} ${
                  isActive(link.href) ? styles.active : ""
                }`}
              >
                {link.label}
              </Link>
            ))}

            {user && (
              <button
                className={styles.mobileLink}
                onClick={logout}
              >
                Log out ({user.name})
              </button>
            )}
          </nav>
        )}
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <span className={styles.brandSmall}>
            <LogoIcon size={16} /> Campus Hub
          </span>

          <span>
            Food, events, tickets and transportation in one place.
          </span>

          <span className={styles.footerMuted}>
            © {new Date().getFullYear()} Campus services
          </span>
        </div>
      </footer>
    </div>
  );
}