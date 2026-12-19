// The login token is kept in a cookie, so both the browser and the server can read it.
import type { IncomingMessage } from "http";

const COOKIE = "token";

function readCookie(cookieHeader: string | undefined, name: string) {
  const match = (cookieHeader ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

// Browser only
export function getToken() {
  if (typeof document === "undefined") return null;
  return readCookie(document.cookie, COOKIE);
}

export function saveToken(token: string) {
  document.cookie = `${COOKIE}=${encodeURIComponent(token)}; path=/; max-age=${60 * 60 * 24}; samesite=lax`;
}

export function clearToken() {
  document.cookie = `${COOKIE}=; path=/; max-age=0`;
}

// Server only (getServerSideProps)
export function getTokenFromReq(req: IncomingMessage) {
  return readCookie(req.headers.cookie, COOKIE);
}

// Reads the user out of the token (no check: the services check it)
export function readUser(token: string | null) {
  if (!token) return null;
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)) as { sub: string; name: string; email: string; role: string };
  } catch {
    return null;
  }
}
