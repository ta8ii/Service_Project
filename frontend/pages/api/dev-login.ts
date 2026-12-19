// LOCAL TESTING ONLY: makes a login token without auth-service.
// It signs the same payload that auth-service will (sub, name, email, role) with DEV_JWT_SECRET.
// It is turned off when DEV_JWT_SECRET is empty or in production.
import { createHmac } from "crypto";
import type { NextApiRequest, NextApiResponse } from "next";

function base64url(input: string | Buffer) {
  return Buffer.from(input).toString("base64url");
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.DEV_JWT_SECRET;
  if (process.env.NODE_ENV === "production" || !secret) {
    return res.status(404).json({ message: "Test login is turned off" });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Use POST" });
  }

  const { sub, name, email, role } = req.body ?? {};
  if (!/^[a-f0-9]{24}$/.test(sub ?? "") || !name || !email || !["student", "admin"].includes(role)) {
    return res.status(400).json({ message: "sub (24 hex chars), name, email and role are required" });
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ sub, name, email, role, iat: now, exp: now + 60 * 60 * 24 }));
  const signature = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");

  res.status(200).json({ token: `${header}.${payload}.${signature}` });
}
