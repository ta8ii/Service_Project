// The frame around every page: top navbar (with a mobile menu) and footer.
import Link from "next/link";
import { useRouter } from "next/router";
import { useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { clearToken, getToken, readUser } from "@/lib/auth";
import { CloseIcon, LogoIcon, LogoutIcon, MenuIcon } from "./Icons";
import styles from "./Layout.module.css";

// The seven sections of the official contract
const LINKS = [
  { href: "/", label: "Home" },
  { href: "/courses/about", label: "Courses" },
  { href: "/cafeteria/about", label: "Cafeteria" },
  { href: "/library/about", label: "Library" },
  { href: "/events/about", label: "Events" },
  { href: "/chat/about", label: "Chat" },
  { href: "/buses/about", label: "Buses" },
];

// Shortcuts for logged-in users (kept from the first version of the navbar)
const ACCOUNT_LINKS = [
  { href: "/cafeteria/checkout", label: "Order food" },
  { href: "/cafeteria/orders", label: "My orders" },
  { href: "/courses/my", label: "My courses" },
  { href: "/events/my-tickets", label: "My tickets" },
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
  // The cookie does not exist on the server. useSyncExternalStore gives "no token" there and the
  // real cookie in the browser. The layout renders again after every page change, so the cookie
  // is read again too (no setState inside an effect is needed).
  const token = useSyncExternalStore(
    () => () => {},
    () => getToken(),
    () => null,
  );
  const user: User | null = readUser(token);

  // The mobile menu is "open for one page": a page change closes it by itself
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === router.asPath;
  const setMenuOpen = (update: (open: boolean) => boolean) =>
    setMenuPath(update(menuOpen) ? router.asPath : null);

  // After logout the layout must render again, even when we are already on "/"
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  function logout() {
    clearToken();
    refresh();
    router.push("/");
  }

  // Every page of a section lights up the link of that section ("/events/live/3" -> Events)
  const isActive = (href: string) =>
    href === "/" ? router.pathname === "/" : router.pathname.startsWith(`/${href.split("/")[1]}`);
  const accountActive = ACCOUNT_LINKS.some((link) => router.pathname === link.href);

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`container ${styles.bar}`}>
          <Link href="/" className={styles.brand}>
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
                className={`${styles.link} ${isActive(link.href) ? styles.active : ""}`}
                aria-current={isActive(link.href) ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className={styles.right}>
            {user ? (
              <div className={styles.user}>
                <details className={styles.account}>
                  <summary className={`${styles.accountButton} ${accountActive ? styles.active : ""}`}>My account</summary>
                  <div className={styles.accountMenu}>
                    {ACCOUNT_LINKS.map((link) => (
                      <Link key={link.href} href={link.href} className={styles.accountLink}>
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </details>
                <span className={styles.avatar} aria-hidden="true">
                  {initials(user.name)}
                </span>
                <span className={styles.userText}>
                  <span className={styles.userName}>{user.name}</span>
                  <span className={styles.userRole}>{user.role}</span>
                </span>
                <button className={styles.iconButton} onClick={logout} title="Log out" aria-label="Log out">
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
                className={`${styles.mobileLink} ${isActive(link.href) ? styles.active : ""}`}
              >
                {link.label}
              </Link>
            ))}
            {user &&
              ACCOUNT_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`${styles.mobileLink} ${router.pathname === link.href ? styles.active : ""}`}
                >
                  {link.label}
                </Link>
              ))}
            {user ? (
              <button className={styles.mobileLink} onClick={logout}>
                Log out ({user.name})
              </button>
            ) : (
              <Link href="/register" className={styles.mobileLink}>
                Create account
              </Link>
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
          <span>Courses, food, books, events, chat and buses in one place.</span>
          <span className={styles.footerMuted}>© {new Date().getFullYear()} Campus services</span>
        </div>
      </footer>
    </div>
  );
}
