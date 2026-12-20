# pages/library

Reserved for the Library section (Student 3).

The home page and the navbar link to `/library/about`, so the first page to add is `about.tsx` in this folder.
Put every page of this section here, so there are no merge conflicts with the other sections.

What is already shared and ready to use:
- `Layout` wraps every page automatically (`pages/_app.tsx`).
- `lib/api.ts`: `apiFetch` (browser) and `serverFetch` (getStaticProps / getServerSideProps).
- `lib/auth.ts`: `getToken`, `getUser`, `getTokenFromReq`.
- Design system: `styles/globals.css` (.btn, .card, .input, .alert ...) and your own CSS module.
- Tailwind is optional. To use it in this folder, see the comments in `styles/tailwind.css`.
