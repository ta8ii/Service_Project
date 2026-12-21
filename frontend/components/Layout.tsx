// The frame around every page: top navbar (with a mobile menu) and footer.
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { clearToken, getToken, readUser } from "@/lib/auth";
import { ChevronDownIcon, CloseIcon, LogoIcon, LogoutIcon, MenuIcon, UserIcon } from "./Icons";
import styles from "./Layout.module.css";

// The seven sections of the official contract
// The admin only has the dashboard
const ADMIN_LINKS = [{ href: "/admin", label: "Dashboard" }];

const STUDENT_LINKS = [
  { href: "/", label: "Home" },
  { href: "/courses/about", label: "Courses" },
  { href: "/cafeteria/about", label: "Cafeteria" },
  { href: "/library/about", label: "Library" },
  { href: "/events/about", label: "Events" },
  { href: "/chat/about", label: "Chat" },
  { href: "/buses/about", label: "Buses" },
];

// Shortcuts for logged-in users
const STUDENT_ACCOUNT_LINKS = [
  { href: "/courses/my", label: "My courses" },
  { href: "/cafeteria/orders", label: "My orders" },
  { href: "/cafeteria/checkout", label: "Order food" },
  { href: "/library/my", label: "My books" },
  { href: "/events/my-tickets", label: "My tickets" },
  { href: "/buses/my-trips", label: "My trips" },
];

type User = { name: string; email: string; role: string };

export function initials(name: string) {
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
  const isAdmin = user?.role === "admin";
  const LINKS = isAdmin ? ADMIN_LINKS : STUDENT_LINKS;
  const ACCOUNT_LINKS = isAdmin ? [] : STUDENT_ACCOUNT_LINKS;

  // An admin has no student pages: any other page sends the admin back to the dashboard
  useEffect(() => {
    if (isAdmin && router.pathname !== "/admin") router.replace("/admin");
  }, [isAdmin, router]);

  // The mobile menu is "open for one page": a page change closes it by itself
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === router.asPath;
  const setMenuOpen = (update: (open: boolean) => boolean) =>
    setMenuPath(update(menuOpen) ? router.asPath : null);

  // The account dropdown works the same way: it closes on every page change
  const [accountPath, setAccountPath] = useState<string | null>(null);
  const accountOpen = accountPath === router.asPath;

  // After logout the layout must render again, even when we are already on "/"
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  function logout() {
    clearToken();
    setAccountPath(null);
    refresh();
    router.push("/");
  }

  // Every page of a section lights up the link of that section ("/events/live/3" -> Events)
  const isActive = (href: string) =>
    href === "/" ? router.pathname === "/" : router.pathname.startsWith(`/${href.split("/")[1]}`);
  const accountActive = router.pathname === "/profile" || ACCOUNT_LINKS.some((link) => router.pathname === link.href);

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`container ${styles.bar}`}>
          <Link href={isAdmin ? "/admin" : "/"} className={styles.brand}>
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
              <div className={styles.account}>
                <button
                  className={`${styles.accountButton} ${accountActive ? styles.active : ""}`}
                  onClick={() => setAccountPath(accountOpen ? null : router.asPath)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {initials(user.name)}
                  </span>
                  <span className={styles.userText}>
                    <span className={styles.userName}>{user.name}</span>
                    <span className={styles.userRole}>{user.role}</span>
                  </span>
                  <ChevronDownIcon size={16} className={`${styles.chevron} ${accountOpen ? styles.chevronOpen : ""}`} />
                </button>

                {accountOpen && (
                  <>
                    <button className={styles.backdrop} aria-label="Close menu" onClick={() => setAccountPath(null)} />
                    <div className={styles.accountMenu} role="menu">
                      <div className={styles.menuHead}>
                        <span className={`${styles.avatar} ${styles.avatarLg}`} aria-hidden="true">
                          {initials(user.name)}
                        </span>
                        <span className={styles.menuHeadText}>
                          <strong>{user.name}</strong>
                          <span>{user.email}</span>
                        </span>
                      </div>
                      {!isAdmin && (
                        <>
                          <Link href="/profile" className={`${styles.accountLink} ${styles.profileLink}`} role="menuitem">
                            <UserIcon size={17} /> My profile
                          </Link>
                          <div className={styles.menuDivider} />
                        </>
                      )}
                      {ACCOUNT_LINKS.map((link) => (
                        <Link key={link.href} href={link.href} className={styles.accountLink} role="menuitem">
                          {link.label}
                        </Link>
                      ))}
                      <div className={styles.menuDivider} />
                      <button className={`${styles.accountLink} ${styles.logoutLink}`} onClick={logout} role="menuitem">
                        <LogoutIcon size={17} /> Log out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className={styles.guest}>
                <Link href="/login" className="btn btn-ghost">
                  Log in
                </Link>
                <Link href="/register" className="btn btn-primary">
                  Sign up
                </Link>
              </div>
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
            {user && !isAdmin && (
              <>
                <span className={styles.mobileTitle}>My account</span>
                <Link
                  href="/profile"
                  className={`${styles.mobileLink} ${router.pathname === "/profile" ? styles.active : ""}`}
                >
                  My profile
                </Link>
                {ACCOUNT_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`${styles.mobileLink} ${router.pathname === link.href ? styles.active : ""}`}
                  >
                    {link.label}
                  </Link>
                ))}
              </>
            )}
            {user ? (
              <button className={styles.mobileLink} onClick={logout}>
                Log out ({user.name})
              </button>
            ) : (
              <>
                <Link href="/login" className={styles.mobileLink}>
                  Log in
                </Link>
                <Link href="/register" className={styles.mobileLink}>
                  Create account
                </Link>
              </>
            )}
          </nav>
        )}
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        {/* .container only sets the side padding; the vertical spacing lives on the inner blocks */}
        <div className="container">
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <span className={styles.brandSmall}>
              <span className={styles.logoSmall}>
                <LogoIcon size={14} />
              </span>
              Campus Hub
            </span>
            <p>Courses, food, books, events, chat and buses. Everything a student needs, in one place.</p>
          </div>
          {!isAdmin && (
            <>
          <div className={styles.footerCol}>
            <span className={styles.footerTitle}>Explore</span>
            {STUDENT_LINKS.slice(1, 4).map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
          </div>
          <div className={styles.footerCol}>
            <span className={styles.footerTitle}>Campus life</span>
            {STUDENT_LINKS.slice(4).map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
          </div>
            </>
          )}
          <div className={styles.footerCol}>
            <span className={styles.footerTitle}>Account</span>
            {isAdmin ? (
              <Link href="/admin">Dashboard</Link>
            ) : user ? (
              <>
                <Link href="/profile">My profile</Link>
                <Link href="/courses/my">My courses</Link>
              </>
            ) : (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/register">Create account</Link>
              </>
            )}
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} Campus Hub · Campus services</span>
          <span>Made for students</span>
        </div>
        </div>
      </footer>
    </div>
  );
}
