# Campus Hub - Frontend

The shared Next.js app (Pages Router, TypeScript) for every Campus Hub section. It talks to the backend only through the API Gateway. Every section keeps its pages in its own folder: `pages/courses`, `cafeteria`, `library`, `events`, `chat`, `buses`.

## Run it locally

```bash
cd frontend
cp .env.example .env.local     # on Windows: copy .env.example .env.local
npm install
npm run dev                    # http://localhost:3000
```

Real login and register need auth-service (4001) and the gateway (4000) running.

| Variable | Used by | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_GATEWAY_URL` | the browser (`apiFetch`) | `http://localhost:4000` |
| `GATEWAY_URL` | the Next.js server (`serverFetch`); falls back to the public URL | same |
| `NEXT_PUBLIC_API_URL` | old name, only a fallback | - |
| `DEV_JWT_SECRET` | development-only test login | empty (off) |

## What is where

| Path | What it does |
| --- | --- |
| `pages/_app.tsx` | Wraps every page in `Layout`; loads `globals.css` and `tailwind.css` |
| `components/Layout.tsx` | Navbar (7 sections, user name, Login/Logout, "My account" shortcuts) and footer |
| `pages/index.tsx` | Home page with the six section cards |
| `pages/login.tsx`, `pages/register.tsx` | Real auth pages: `POST /api/auth/login` and `/api/auth/register`, save `accessToken`, go to `/` |
| `components/AuthForm.tsx` | The form behind both pages |
| `components/DevLogin.tsx` | Local test login. Shown only in `npm run dev`, only when the user opens it. Never used automatically. `/api/dev-login` answers 404 in production |
| `lib/auth.ts` | Token cookie (`token`, 7 days, path `/`): `getToken`, `setToken`, `clearToken`, `getUser`, `getTokenFromReq`. Old names `saveToken` and `readUser` still work |
| `lib/api.ts` | `apiFetch(path, options)` for the browser and `serverFetch(path, token?)` for the server. They add the Bearer token, handle JSON and throw an `ApiError` (message from the service, or "Could not reach the server") |
| `styles/globals.css` | The team's design system (colors, `.btn`, `.card`, `.input` ...) |
| `styles/tailwind.css` | Tailwind setup (see below) |

```ts
// Browser
const books = await apiFetch<Book[]>("/api/books");
await apiFetch("/api/borrowings", { method: "POST", body: { bookId } });   // object or JSON string

// Server
const books = await serverFetch<Book[]>("/api/books");
const mine = await serverFetch("/api/borrowings/me", getTokenFromReq(ctx.req));
```

## Tailwind CSS

Tailwind v4 is installed **without its reset**, so the existing design and CSS modules do not change. Its colors use the team's variables (`bg-accent`, `text-muted`, `border-line` ...). It only scans the files listed under `@source` in `styles/tailwind.css` (home page, `components/home`, `pages/library`). To use it in another file or folder, add it to that list. Do not write the class name `container` in those files; use `mx-auto max-w-[1120px] px-4`.

## Deploy to Vercel

1. Push the repository to GitHub.
2. In Vercel choose **Add New > Project** and import the repository.
3. Set **Root Directory** to `frontend`. The framework is detected as Next.js; keep `npm install` and `next build`.
4. Add these environment variables (Production and Preview), both set to the **public URL of the deployed gateway** (no `/` at the end, never localhost):
   - `NEXT_PUBLIC_GATEWAY_URL`
   - `GATEWAY_URL`
5. Do **not** set `DEV_JWT_SECRET` on Vercel.
6. Press **Deploy**. Every push to `main` redeploys; other branches get preview URLs.
7. Deploy the frontend **last**: the SSG/ISR pages load data from the gateway during the build. If the services were asleep, wake them and press **Redeploy**.
8. The browser calls the gateway directly, so the gateway must allow the Vercel domain (CORS).

`NEXT_PUBLIC_` values are saved at build time: redeploy after changing them.