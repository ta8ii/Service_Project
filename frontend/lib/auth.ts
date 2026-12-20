// The login token is kept in a cookie named "token" (7 days, path "/"),
// so both the browser and the Next.js server can read it.
//
// Existing exports (getToken, saveToken, clearToken, getTokenFromReq, readUser) keep working.
// setToken and getUser are the names used by the official contract.
import Cookies from "js-cookie";
import { jwtDecode } from "jwt-decode";
import type { IncomingMessage } from "http";

const COOKIE = "token";
const COOKIE_DAYS = 7; // same as the JWT lifetime

export type Role = "student" | "admin";

// What is inside the token (decided in the team contract)
export type User = {
  sub: string;
  name: string;
  email: string;
  role: Role;
  iat?: number;
  exp?: number;
};

// Server side: parse the "Cookie" header by hand (js-cookie only works in the browser)
function readCookie(cookieHeader: string | undefined, name: string) {
  const match = (cookieHeader ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  const value = match.slice(name.length + 1);
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// Browser only
export function getToken(): string | null {
  if (typeof document === "undefined") return null;
  return Cookies.get(COOKIE) ?? null;
}

export function setToken(token: string) {
  Cookies.set(COOKIE, token, {
    expires: COOKIE_DAYS,
    path: "/",
    sameSite: "lax",
    secure: typeof window !== "undefined" && window.location.protocol === "https:",
  });
}

// Old name, kept so the cafeteria and events code does not break
export const saveToken = setToken;

export function clearToken() {
  Cookies.remove(COOKIE, { path: "/" });
}

// Server only (getServerSideProps)
export function getTokenFromReq(req: Pick<IncomingMessage, "headers">): string | null {
  return readCookie(req.headers.cookie, COOKIE);
}

// Reads the user out of a token. It does NOT check the signature (the services do that),
// but an expired or broken token gives null, so the navbar never shows a stale user.
export function readUser(token: string | null): User | null {
  if (!token) return null;
  try {
    const user = jwtDecode<User>(token);
    if (user.exp && user.exp * 1000 < Date.now()) return null;
    return user;
  } catch {
    return null;
  }
}

// The logged-in user from the cookie (browser only), or null
export function getUser(): User | null {
  return readUser(getToken());
}
