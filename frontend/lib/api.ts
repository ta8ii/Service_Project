/* eslint-disable @typescript-eslint/no-explicit-any */
// Every call goes to the API gateway, never to a service directly.
import { getToken } from "./auth";

// The gateway URL. NEXT_PUBLIC_GATEWAY_URL is the official name; NEXT_PUBLIC_API_URL is the
// old name and still works. (NEXT_PUBLIC_ values must be read like this so Next.js can inline them.)
const PUBLIC_URL = (
  process.env.NEXT_PUBLIC_GATEWAY_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000"
).replace(/\/+$/, "");

// Used by the browser (and kept as an export because existing code imports it)
export const API_URL = PUBLIC_URL;

// The Next.js server may use a different (for example private) gateway address
function serverUrl() {
  return (process.env.GATEWAY_URL || PUBLIC_URL).replace(/\/+$/, "");
}

// An Error that also knows the HTTP status (0 = the gateway could not be reached)
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Turns a failed response into an Error with the message the service sent
async function readResponse(res: Response) {
  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null; // not JSON (for example an HTML error page from a proxy)
    }
  }
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
    throw new ApiError(message ?? `Request failed (${res.status})`, res.status);
  }
  return data;
}

async function send(url: string, init: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("Could not reach the server. Please try again later.", 0);
  }
  return readResponse(res);
}

// In the browser: adds the login token from the cookie automatically.
// "body" may be a ready JSON string (old style) or a plain object (it is turned into JSON).
export async function apiFetch<T = any>(
  path: string,
  init: Omit<RequestInit, "body"> & { body?: BodyInit | object | null } = {},
): Promise<T> {
  const token = getToken();
  const { body, ...rest } = init;
  const isRaw = body == null || typeof body === "string" || body instanceof FormData || body instanceof Blob;
  return send(`${API_URL}${path}`, {
    ...rest,
    body: body == null ? undefined : isRaw ? (body as BodyInit) : JSON.stringify(body),
    headers: {
      ...(body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...rest.headers,
    },
  });
}

// On the Next.js server (getServerSideProps, getStaticProps): the token is passed in
export async function serverFetch<T = any>(path: string, token?: string | null): Promise<T> {
  return send(`${serverUrl()}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}
