# cms-ai

A blog with an AI-assisted admin area. Next.js 15 (App Router) · React 19 · Prisma + Postgres · Clerk (admin only) · Cloudinary · Google Gemini.

Public pages are pre-rendered static HTML, revalidated hourly and purged on publish. The admin area is server-rendered behind Clerk.
Full architecture, decisions (ADRs) and checklists: [`PROJECT_DOCUMENTATION.md`](PROJECT_DOCUMENTATION.md).
Measured before/after numbers: [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md).

## Quick start

```bash
cp .env.example .env.local     # fill in DATABASE_URL at minimum
npm install
npx prisma db push             # create tables + indexes
npm run db:seed                # optional: 24 demo posts, 8 tags, 4 sample phones, 4 sample laptops
npm run dev
```

Open http://localhost:3000. The admin area lives at `/dashboard`; set `ADMIN_USER_IDS` to your Clerk user ID (production refuses everyone when it is empty). Set `AMAZON_ASSOCIATE_TAG` to your Amazon Associates tracking ID and amazon.in store links on phone and laptop pages carry it.

## Pages

| Reader pages                                            | What it is                                                                                                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`, `/page/N`                                          | Latest story, more stories, latest phones, latest laptops, an interactive phone teardown, topics; then the paginated archive                          |
| `/phones`, `/phones/page/N`                             | Every published phone, newest launch first, with brand filters                                                                                        |
| `/phones/brand/{brand}`                                 | One page per brand                                                                                                                                    |
| `/phones/{slug}`                                        | One page per phone: spec poster, key specs, scroll story, 3D colour viewer, prices, full specifications, our review, reader reviews and quick answers |
| `/laptops`, `/laptops/brand/{brand}`, `/laptops/{slug}` | The same listings, brand hubs and pages for laptops: a drawn laptop instead of a phone, laptop spec groups, configurations with their chip            |
| `/blog/{slug}`                                          | Article with contents list, reading-progress bar, share links and related stories                                                                     |
| `/topic`, `/tags/{tag}`                                 | A–Z topic index and one page per topic                                                                                                                |
| `/search?q=`                                            | Search over titles, descriptions, article text and topics (not indexed by Google)                                                                     |
| `/contact`                                              | Contact form; messages are stored in the database and read at `/messages`                                                                             |
| `/about`, `/terms`, `/privacy`                          | About page and legal pages (the date shown comes from `siteConfig.legalUpdated`)                                                                      |

Every reader page has a light/dark toggle in the header. Until the reader picks one, the theme follows their system setting; the admin stays light. Teardown copy (parts, what to check, typical specs) lives in `src/lib/teardown.ts`.

Add phones at `/dashboard/phones` and laptops at `/dashboard/laptops`: type the brand and model, paste a spec sheet and press **Fill with AI**, check the fields, then publish. Each device gets its own page, share image, structured data and sitemap entry. Moderate reader reviews of both at `/dashboard/reviews`; only approved reviews appear.

The contact form and the device pages need their tables (`ContactMessage`, `Phone` with its `kind` column, `PhoneReview`): run `npx prisma db push` against each database once, and again after pulling the laptop feature (it adds `Phone.kind`). Design tokens and component rules: [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).

## Scripts

| Command                                                   | What it does                                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `start`                         | Next.js dev server, production build, production server                                  |
| `npm run preview`                                         | Production build + server on :3001 in `.next-preview`, safe to run next to `npm run dev` |
| `npm run lint` · `typecheck` · `format:check`             | ESLint (no `any`), `tsc --noEmit`, Prettier                                              |
| `npm test`                                                | Vitest unit tests (`tests/unit`)                                                         |
| `npm run test:e2e`                                        | Playwright against `next start` on :3200 (needs a build + seeded DB)                     |
| `npm run perf:bundle`                                     | First-load JS per route, gzip; fails above 150 KB on public routes                       |
| `npm run perf:lighthouse -- --base http://localhost:3200` | Lighthouse 13 mobile, median of 3 runs                                                   |
| `npm run analyze`                                         | Bundle analyzer treemaps                                                                 |
| `npm run db:push` · `db:seed` · `db:studio`               | Prisma schema sync, demo data, data browser                                              |

## Judging speed: use `npm run preview`, not `npm run dev`

`next dev` is slow by design, so don't judge performance from it:

- It compiles each route the first time you open it.
- It renders every request on demand, with no static pages.
- It never prefetches links.
- Every uncached page waits on the database: from the development machine, each query to Neon in us-west-2 took about 300 ms, and a sleeping Neon compute adds about 3 s.

Measured on this project with real data:

|                 | Dev                                                        | Production  |
| --------------- | ---------------------------------------------------------- | ----------- |
| Click → article | 0.1–0.25 s once compiled and cached; 3–5 s on a cold cache | 0.06–0.11 s |
| Home page HTML  | —                                                          | 5–20 ms     |

Run `npm run preview` and open http://localhost:3001 to see production behaviour locally.

## Deploying

Vercel: import the repo, set the variables from `.env.example`, keep the region in `vercel.json` (`pdx1`) next to the database.
Self-hosting: `docker build` with the provided `Dockerfile` (standalone output) and put a CDN in front. Pass the public origin as a build argument, for example `docker build -t cms-ai --build-arg NEXT_PUBLIC_SITE_URL=https://blog.example.com --build-arg DATABASE_URL=... .`: canonical links, the sitemap, robots.txt and share images are fixed at build time, so the image build stops with an error when `NEXT_PUBLIC_SITE_URL` is empty.
`NEXT_PUBLIC_SITE_URL` outside Docker: a production build without it (and not on Vercel) still succeeds, but logs a warning and uses `http://localhost:3000` in those URLs. Set it before any build you deploy.
The full checklist is in `docs/PERFORMANCE_REPORT.md` → "Deployment checklist".
