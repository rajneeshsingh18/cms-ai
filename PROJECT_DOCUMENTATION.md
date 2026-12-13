# cms-ai — Project documentation

> Version 0.3.0 · branch `perf/production-hardening` · last updated 2026-12-12
> Measured results live in [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md); this file explains the system and why it is built this way.

## Contents

1. [Overview](#1-overview)
2. [Directory structure](#2-directory-structure)
3. [Stack and versions](#3-stack-and-versions)
4. [Architecture decision records](#4-architecture-decision-records)
5. [Data flow and rendering strategy](#5-data-flow-and-rendering-strategy)
6. [HTTP surface: pages, feeds, API, Server Actions](#6-http-surface)
7. [Database](#7-database)
8. [Performance baseline and optimization plan](#8-performance-baseline-and-optimization-plan)
9. [Security checklist](#9-security-checklist)
10. [SEO checklist](#10-seo-checklist)
11. [Accessibility checklist (WCAG 2.2 AA)](#11-accessibility-checklist-wcag-22-aa)
12. [Deployment and environment variables](#12-deployment-and-environment-variables)
13. [Testing strategy](#13-testing-strategy)
14. [Monitoring and observability](#14-monitoring-and-observability)
15. [Roadmap](#15-roadmap)

---

## 1. Overview

A single-author blog with an AI-assisted admin area. Readers get static HTML from a CDN; the author writes in a Tiptap editor, uploads images to Cloudinary, and can ask Gemini for drafts, tags and meta descriptions. The site also publishes one page per phone (specs, prices, a review and reader ratings), generated from structured data the editor enters at `/dashboard/phones` (ADR-016 to ADR-020), and one page per laptop from `/dashboard/laptops`, built on the same tables and plumbing with a `kind` column (ADR-021).

```mermaid
flowchart LR
  subgraph Readers
    B[Browser]
  end
  subgraph Edge["CDN / Vercel edge"]
    C[(Full-route cache<br/>s-maxage=3600<br/>swr=86400)]
    MW[Middleware<br/>Clerk, admin routes only]
  end
  subgraph Server["Next.js 15 server (Node)"]
    P[Public pages<br/>SSG + ISR]
    A[Admin pages<br/>dynamic, Clerk]
    SA[Server Actions<br/>auth + Zod + sanitize]
    API["/api/posts"]
    DC[(Data cache<br/>unstable_cache, tags)]
  end
  DB[(Postgres · Neon<br/>us-west-2)]
  CL[Cloudinary<br/>images + transforms]
  G[Gemini API]
  CK[Clerk]

  B -- "GET /, /blog/*, /tags/*, /phones/*" --> C
  C -- miss / stale --> P
  P --> DC --> DB
  B -- "/dashboard, /posts/*" --> MW --> A
  MW <--> CK
  A --> DB
  A -- form posts --> SA
  SA --> DB
  SA -- upload --> CL
  SA -- prompts --> G
  SA -- "revalidateTag()" --> DC
  B -- "img srcset (f_auto, w_N)" --> CL
```

**Request paths in one sentence each**

- **Reader** → CDN serves the cached HTML (TTFB ≈ CDN latency). On a miss, Next renders from the tagged data cache, which only touches Postgres when the cache is empty or purged.
- **Author** → middleware forces a Clerk session; the admin layout and every page, action and API handler re-check the `ADMIN_USER_IDS` allow-list.
- **Publish** → the Server Action writes, then calls `revalidateTag('posts' | 'tags' | 'post:<slug>')`, so every listing, tag page, feed and sitemap refreshes on the next request instead of after the hour.

## 2. Directory structure

```text
cms-ai/
├── .github/workflows/ci.yml        CI: format, lint, typecheck, unit → build, budgets, e2e, Lighthouse
├── docs/
│   ├── openapi.yaml                Admin JSON API contract
│   ├── PERFORMANCE_REPORT.md       Before/after measurements + deployment checklist
│   └── performance/baseline|after  Raw Lighthouse medians, bundle sizes, build output
├── prisma/
│   ├── schema.prisma               Post ⟷ Tag (implicit m:n), ContactMessage, Phone (kind PHONE | LAPTOP) ⟶ PhoneReview
│   ├── seed.ts                     Deterministic demo content (24 posts, 8 tags, 4 phones, 4 laptops; sample reader reviews on localhost only)
│   └── seed-phones.ts · seed-laptops.ts   The sample devices
├── scripts/perf/
│   ├── bundle-report.mjs           First-load JS per route (gzip) + budget gate
│   └── lighthouse.mjs              Lighthouse ×N, median table
├── src/
│   ├── middleware.ts               Clerk on admin/sign-in/API routes only
│   ├── instrumentation.ts          Env validation at boot; structured onRequestError
│   ├── app/
│   │   ├── layout.tsx              Root: Archivo via next/font, theme head script, metadata defaults, no Clerk
│   │   ├── globals.css · tokens.css   The public stylesheet · design tokens shared with the admin sheet (ADR-017)
│   │   ├── (public)/               Reader site — all static/ISR
│   │   │   ├── layout.tsx          Header, <main> with a keyed Fragment (ADR-015), footer
│   │   │   ├── page.tsx            Home (page 1) with the phone teardown
│   │   │   ├── page/[page]/        /page/2…N
│   │   │   ├── blog/[slug]/        Article: JSON-LD, OG, priority hero, related posts
│   │   │   ├── tags/[tagName]/     Tag archive
│   │   │   ├── phones/             /phones, page/[page], brand/[brand], [slug] and its opengraph-image (ADR-016)
│   │   │   ├── laptops/            The same four routes for laptops (ADR-021)
│   │   │   ├── topic/ · about/     Topic index · About
│   │   │   ├── contact/ · terms/ · privacy/ · search/   Contact form, legal pages, site search (noindex)
│   │   │   ├── preview/            Draft preview from localStorage (noindex, client-only)
│   │   │   └── error.tsx
│   │   ├── (admin)/                Author area — dynamic, ClerkProvider lives here
│   │   │   ├── layout.tsx          Session + allow-list gate, 403 screen
│   │   │   ├── admin.css           Admin stylesheet, loaded on top of globals.css (ADR-017)
│   │   │   ├── posts/actions.ts    All post Server Actions (auth → Zod → sanitize → write → revalidate)
│   │   │   ├── posts/new · edit/[id] · filter/[tagName]
│   │   │   ├── tags/ (actions.ts)  Tag manager
│   │   │   ├── dashboard/phones/   Phone list, new, [id]: the form, Fill with AI, actions (ADR-016)
│   │   │   ├── dashboard/laptops/  The laptop manager: its own form model and fields, the shared shell parts (ADR-021)
│   │   │   ├── dashboard/reviews/  Reader-review moderation queue (ADR-020)
│   │   │   └── dashboard/ · settings/
│   │   ├── sign-in/                Clerk <SignIn/> (own ClerkProvider)
│   │   ├── api/posts/route.ts      Admin JSON API (see docs/openapi.yaml)
│   │   ├── api/phones/preview/     Draft mode on for admins (?id=, phones and laptops), off for anyone (?exit=1[&kind=LAPTOP])
│   │   ├── feed.xml/route.ts       RSS 2.0
│   │   ├── sitemap.ts · robots.ts · opengraph-image.tsx · icon.tsx · apple-icon.tsx
│   │   └── not-found.tsx · global-error.tsx
│   ├── components/
│   │   ├── PostCard · PostIndex · TagsCloud · PaginationControls   Server components
│   │   ├── PublicHeader · PublicFooter · JsonLd                    Server components
│   │   ├── HoverPrefetchLink.tsx   Client: prefetch on hover/focus/touch
│   │   ├── SiteNav · ThemeToggle   Client: header links, mobile menu, light/dark toggle (ADR-013)
│   │   ├── PhoneTeardown · PhoneTeardownLoader   Client: homepage teardown, own chunk (ADR-014)
│   │   ├── PhoneCard · PhoneIllustration   Server: phone card · generic drawn phone, no brand
│   │   ├── LaptopCard · LaptopIllustration Server: laptop card · generic drawn laptop (lid open, front and side), no brand
│   │   ├── phones/                 page/ story/ motion/ viewer/ reviews/ listing/ (ADR-016 to ADR-020); several parts now serve both kinds
│   │   ├── laptops/                page/ story/ listing/: what differs for laptops (ADR-021)
│   │   ├── TiptapEditor · AffiliateHelper · PostList · admin/      Admin client UI
│   │   └── ui/                     13 shadcn primitives actually in use
│   └── lib/
│       ├── posts.ts                Cached read model (unstable_cache + React cache, tags)
│       ├── revalidate.ts           Tag/path purges after writes
│       ├── auth.ts · admin-policy.ts   Session + allow-list (fails closed in production)
│       ├── validation.ts           Zod schemas for every write boundary
│       ├── sanitize.ts             HTML allow-list (sanitize-html)
│       ├── rate-limit.ts           Token bucket for AI / upload / API / forms
│       ├── client-address.ts       Rate-limit key: the trusted X-Forwarded-For entry (TRUSTED_PROXY_HOPS)
│       ├── devices/                Kind registry and the kind-independent core: queries, admin writes, zod, formatting, SEO, AI (ADR-021)
│       ├── phones/                 data, schema, format, seo, admin, ai, moderation, palettes, art, types (bound to kind PHONE)
│       ├── laptops/                data, schema, format, seo, admin, ai, art, types (bound to kind LAPTOP)
│       ├── gemini.ts               Server-only Gemini client
│       ├── image-loader.ts         next/image → Cloudinary URL transforms
│       ├── images.ts · body-images.ts  Blur placeholders, intrinsic sizes, body srcset
│       ├── seo.ts · site.ts        JSON-LD, RSS, canonical URLs
│       ├── content.ts              Excerpts, slugs, reading time, tag parsing
│       ├── theme.ts · teardown.ts  Theme head script and storage key · teardown part data
│       ├── env.ts · logger.ts · prisma.ts · utils.ts
├── tests/
│   ├── unit/                       Vitest: lib modules and components (582 tests)
│   └── e2e/                        Playwright: reader journeys + HTTP guarantees
├── next.config.ts                  Headers/CSP, ISR expiry, image loader, redirects
├── lighthouserc.json · playwright.config.ts · vitest.config.ts · eslint.config.mjs
├── Dockerfile · .dockerignore · vercel.json · .env.example
```

## 3. Stack and versions

| Layer      | Choice                                      | Version         | Notes                                                             |
| ---------- | ------------------------------------------- | --------------- | ----------------------------------------------------------------- |
| Runtime    | Node.js                                     | ≥ 20.9 (CI: 20) | `engines` enforced                                                |
| Framework  | Next.js App Router                          | 15.5.29         | Upgraded from 15.4.1 (patched release line)                       |
| UI         | React / React DOM                           | 19.1.10         | Patched for the 2025 RSC advisories; pinned to Clerk's peer range |
| Language   | TypeScript                                  | 5.9             | `strict`, no `any` (lint error)                                   |
| Styling    | Tailwind CSS v4 + `@tailwindcss/typography` | 4.x / 0.5.20    | CSS-first config in `globals.css`                                 |
| Fonts      | `next/font/google` Inter                    | —               | Self-hosted, `display: swap`, CSS variable                        |
| Motion     | GSAP + ScrollTrigger                        | 3.15            | Phone pages only, loaded on the first interaction (ADR-018)       |
| 3D         | three.js                                    | 0.187           | Phone pages only, loaded near the viewer after an interaction     |
| ORM / DB   | Prisma + PostgreSQL (Neon)                  | 6.19.3 / PG 16  |                                                                   |
| Auth       | Clerk `@clerk/nextjs`                       | 6.39            | Admin + sign-in routes only                                       |
| Images     | Cloudinary (upload + delivery)              | SDK 2.11        | Custom `next/image` loader                                        |
| AI         | `@google/genai`                             | 1.52            | `gemini-2.5-flash` default, server-only                           |
| Editor     | Tiptap                                      | 3.x             | StarterKit (incl. Link, Underline) + Image                        |
| Validation | Zod                                         | 3.25            |                                                                   |
| Sanitizing | sanitize-html                               | 2.18            |                                                                   |
| Tests      | Vitest · Playwright                         | 3.2 · 1.54      |                                                                   |
| Quality    | ESLint 9 (flat) · Prettier 3                |                 |                                                                   |
| Monitoring | `@vercel/speed-insights` + JSON logs        | 1.3             | RUM Web Vitals on Vercel only                                     |

**Removed** (unused or replaced; every removal was checked with a repo-wide import search): ~20 Radix packages, `framer-motion`, `gsap` (added back for the phone pages, ADR-018), `openai`, `recharts`, `embla-carousel-react`, `cmdk`, `date-fns`, `input-otp`, `vaul`, `react-day-picker`, `react-resizable-panels`, `react-hook-form`, `@hookform/resolvers`, `next-themes`, three Tiptap extensions now in StarterKit, `ts-node`, `@types/marked`, `autoprefixer`, and 33 unused shadcn files. `motion` is kept because `src/components/background-gradient-animation.tsx` (work in progress, not yet imported) uses it.

## 4. Architecture decision records

### ADR-001 — Refactor in place, not a rewrite

- **Context:** the brief asks for production-grade performance without breaking behaviour. The existing data model, editor and admin flows work.
- **Decision:** keep routes, schema and admin UX; replace the rendering, caching, security and image layers underneath.
- **Consequences:** every URL that existed still resolves (the old `/?page=N` redirects to `/page/N`). The schema change is a single additive index. The cost is that some legacy admin components (dashboard, settings, tag table) keep their original style.

### ADR-002 — Clerk only where it is needed

- **Context:** `<ClerkProvider>` wrapped the root layout and the middleware matched every route. Readers downloaded **310 KB of Clerk JavaScript** on the home page, and the dev-instance handshake added a redirect chain that Lighthouse priced at **1.75 s**. Public pages also became dynamic because `auth()` read cookies.
- **Decision:** `ClerkProvider` moves into `(admin)/layout.tsx` and `sign-in/layout.tsx`. The middleware matcher lists only admin, sign-in and `/api/posts` paths and calls `auth.protect()`.
- **Trade-off:** the public header cannot show "signed in as…". It links to `/dashboard` instead, which is acceptable for a single-author blog.

### ADR-003 — Static generation + hourly ISR + tag purges

- **Context:** the home and tag pages were `no-store` dynamic renders hitting Postgres on every view; Neon is in us-west-2.
- **Decision:** every public page exports `revalidate = 3600`, and article, tag and page-N routes pre-render via `generateStaticParams`. Reads go through `unstable_cache` with tags (`posts`, `tags`, `post:<slug>`) plus React `cache()`. Writes call `revalidateTag`. `expireTime` is 90 000 s, so the CDN header is `s-maxage=3600, stale-while-revalidate=86400`.
- **Consequences:** reader TTFB no longer depends on the database. New content appears on the next request after publish. The worst case for an out-of-band DB edit is one hour.
- **Alternative rejected:** PPR/`dynamicIO` is still experimental on 15.x.

### ADR-004 — Cloudinary as the image CDN (custom loader)

- **Context:** images were already on Cloudinary, but one in-article image was served at **3.1 MB** and cards used `fill` without `sizes`. The Next image optimizer would re-encode images Cloudinary can already transform at the edge.
- **Decision:** `images.loader = 'custom'` rewrites to `f_auto,c_limit,w_<w>,q_auto`, which gives AVIF or WebP per browser at the requested width. Body images get a Cloudinary `srcset`, `sizes`, `loading="lazy"`, `decoding="async"` and intrinsic `width`/`height` (fetched once via `fl_getinfo` and cached forever). Heroes get a 16-px blurred placeholder. Non-Cloudinary URLs pass through unchanged.
- **Trade-off:** HTML grows about 4 KB gzip per article because of the `srcset` markup, in exchange for megabytes of image savings.

### ADR-005 — Sanitize post HTML on write and on render

- **Context:** post HTML was rendered with `dangerouslySetInnerHTML` unsanitized, so a stored XSS could hijack an admin session.
- **Decision:** a `sanitize-html` allow-list (tags, attributes, `http(s)`/`mailto` schemes, `text-align` and affiliate-button styles only) runs in every write path and again at render. Render also demotes `<h1>` to `<h2>` (one h1 per page) and lazy-loads images. `target=_blank` links get `noopener noreferrer`.
- **Why not DOMPurify + jsdom:** that would add a 2 MB server dependency for the same guarantee.

### ADR-006 — CSP with `'unsafe-inline'` scripts on static pages

- **Context:** nonce-based CSP requires dynamic rendering, which would forfeit ADR-003.
- **Decision:** the public CSP is `script-src 'self' 'unsafe-inline'` with no third-party script origins, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. Admin routes get a separate CSP that adds the exact Clerk Frontend API host (decoded from the publishable key) and Cloudflare Turnstile.
- **Consequence:** XSS prevention relies primarily on ADR-005. CSP limits exfiltration and framing.
- **Revisit if:** Next ships hash-based CSP for static output.

### ADR-007 — In-memory token-bucket rate limiting

- **Context:** AI and upload actions cost money per call. The site has one author.
- **Decision:** an LRU-bounded token bucket keyed by user ID, applied as:

  | Scope                     | Burst | Refill       |
  | ------------------------- | ----- | ------------ |
  | AI                        | 5     | 10/min       |
  | Uploads                   | 10    | 20/min       |
  | API                       | 30    | 60/min       |
  | Contact form, per IP      | 3     | 1 per 10 min |
  | Contact form, all senders | 30    | 1/min        |

- **Limitation:** limits are per server instance. With several instances, swap the implementation for Upstash Ratelimit (same call signature). No dependency is added until that need exists.

### ADR-008 — AI and secrets are server-only

- **Context:** the Gemini key was read from `NEXT_PUBLIC_GEMINI_API_KEY` in client components, so it shipped in browser JavaScript. A public `/test/gemini` page exposed generation to anyone.
- **Decision:** all AI calls go through admin-checked, rate-limited Server Actions using `GEMINI_API_KEY`. Model output (Markdown) is converted with `marked` and then sanitized. The test page is deleted. `src/lib/env.ts` still accepts the old variable names, with a deprecation warning, so existing deployments keep working.
- **Action required:** rotate the old key. It has been public.

### ADR-009 — Static pagination URLs

- **Decision:** `/page/N` (pre-rendered for N ≤ 5, ISR beyond) replaces `?page=N`, which forced dynamic rendering. Old links get a 308 redirect, and `/page/1` redirects to `/`.

### ADR-010 — Server components and CSS motion on public pages

- **Decision:** `PostCard`, `TagsCloud`, `PaginationControls`, header and footer are server components. The only client JS on reader pages is Next's runtime, `next/link`/`next/image` and the 1 KB hover-prefetch link. framer-motion float effects became a CSS `@keyframes` animation gated by `motion-safe:`.

### ADR-011 — Public design system ("the handset")

- **Context:** the public pages used the create-next-app look (Inter, stone palette, floating cards), with no contact, legal or search pages. The site is a smartphone-review publication.
- **Decision:** one token set and one condensed grotesque (Archivo with its width axis). Glass-grey panels with device-like corners, and a red notification dot as the only accent. Full reference: [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md). `TagsCloud` is replaced by `TopicChips`. `SiteNav` is the one new client component on reader pages (+5 KB JS). Articles gain a table of contents (h2 ids added at render, `src/lib/toc.ts`), share links and breadcrumbs. New pages: `/contact`, `/terms`, `/privacy`, `/search`.
- **Consequence, measured:** Lighthouse mobile scores stay at 98–100 across all four categories. The trade-off is LCP. The Archivo file is 89 KB, against 48 KB for Inter, and on simulated slow 4G it competes with the LCP image. Home LCP went from 1.95 s to 2.21 s; blocking the font in an A/B run brings it back to 1.91 s. On articles the full-width hero image is now the LCP element (median 2.18–2.43 s, against 0.91 s when text was the LCP). Both remain inside Google's "good" threshold (2.5 s). The fix is a self-hosted subset of Archivo, limited to the weights and widths in use (roadmap, §15).

### ADR-012 — Contact messages stored in Postgres, read in the admin

- **Context:** the site needs a working contact form without adding an email or form service.
- **Decision:** `/contact` is a static page whose form posts to a Server Action (`sendContactMessage`). The action validates with Zod (`contactInputSchema`), drops honeypot submissions silently, rate-limits per IP and globally (ADR-007), and stores a `ContactMessage` row. Logs carry no personal data. Admins read, mark and delete messages at `/messages`, which sits behind the same Clerk middleware, CSP and `noindex` as the other admin routes.
- **Limitation:** nobody is notified of a new message. Check `/messages`, or add an email notification (roadmap). The table must exist in production: run `npx prisma db push`.

### ADR-013 — Reader colour theme with a toggle

- **Context:** readers get a light and a dark theme with a toggle. Public pages are static (ADR-003), so the server cannot know a reader's preference, and a theme applied after hydration flashes white on dark-mode phones. The admin keeps its own light design.
- **Decision:** a blocking inline script in `<head>` (`themeInitScript`, `src/lib/theme.ts`, under 0.4 KB) sets `html[data-theme]` before first paint. It uses the reader's stored choice (`localStorage.theme`), or else `prefers-color-scheme`. Dark values override the tokens only under `[data-theme='dark'] [data-site='public']`, so admin pages never change. `ThemeToggle` is one button named "Dark theme" whose `aria-pressed` carries the state. Its icons swap in CSS (the `theme-dark:` variant), so they are right before hydration. It follows OS changes until the reader chooses and keeps other tabs in sync (`storage` event). It also updates `<meta name="theme-color">` and crossfades with a view transition unless reduced motion is on.
- **Consequences:** the inline script relies on `'unsafe-inline'` (ADR-006); if the CSP moves to hashes, add this script's hash. When React re-renders the whole page on the client (any hydration error, often caused by a browser extension), it strips `data-theme` from `<html>`. The toggle therefore re-derives the theme in a layout effect, before paint, instead of reading it back from the DOM (e2e: "the theme survives React re-rendering the page on the client"). Every dark text pair meets WCAG AA, and Lighthouse accessibility is 100 in both themes (contrast table in [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)).
- **Alternative rejected:** `next-themes`, a dependency and a root context provider for about 60 lines of code.

### ADR-014 — Interactive phone teardown on the homepage

- **Context:** the homepage gets a signature feature in the spirit of teardown infographics. It must not ship a 3D engine to phones or copy a real device.
- **Decision:** `PhoneTeardown` (client) draws a generic phone, with no brand and no real model, as seven inline-SVG layers. Each layer is drawn flat in plan coordinates and projected with a single SVG `matrix()`; drawing its outline twice, offset by its thickness, makes it read as a slab. CSS transforms explode and reassemble the stack with a staggered transition. An `IntersectionObserver` plays the explode once on first view, and it is skipped under `prefers-reduced-motion`. Part copy lives in `src/lib/teardown.ts` (unit-tested). Each part links to on-site search (`/search?q=battery`).
- **Accessibility:** the drawing is `role="img"` with a label that names the layers. The real control is an ordered list of `aria-pressed` buttons, and the details panel is `aria-live`. Clicking the drawing is only a pointer shortcut.
- **Bundle:** Next maps client modules that every public page uses (`HoverPrefetchLink`, `next/form`) to the homepage's chunk, so every page downloads that chunk. A static import put the teardown in it too, which cost every page about 3 KB gzip. `PhoneTeardownLoader` (client) loads the teardown with `next/dynamic` into its own 4.4 KB gzip chunk; it is still server-rendered. Calling `next/dynamic` from the server page did not split the code. Class names are template strings, not `cn()`, because `tailwind-merge` would add 8 KB.
- **Cost, measured:** homepage first-load JS 114 → 115 KB gzip in the route table, plus the 4.4 KB chunk. Lighthouse mobile on `/`: Performance 98, Accessibility 100, LCP within run-to-run noise.
- **Alternatives rejected:** WebGL with three.js (well over 100 KB gzip of JS, plus GPU work on mid-range phones); a raster infographic (not interactive, not accessible, heavier).

### ADR-015 — Keyed Fragment around the page in the public layout

- **Context:** the theme e2e test failed on roughly 1 load in 100: a dark-mode reader got the light theme. The cause was React error #418, a hydration mismatch. It makes React discard the server HTML and re-render the whole page on the client, which costs main-thread time, strips `<html>` attributes and drops focus and typed text. No real mismatch existed. Next 15.5 bundles a React 19.2 canary. If hydration reaches `<main>` while the router element inside it still waits for a client JS chunk, React pauses. When the chunk arrives, React replays `<main>` without rewinding its position in the DOM (`replaySuspendedUnitOfWork`, host-component branch). It then finds the page's first `<div>` where it expects `<main>`.
- **Evidence:** a probe in React's mismatch handler logged the fiber `main`, the hydration parent `main` and the DOM cursor `div.page-container`. With the page's JS chunks delayed at random (30–430 ms, Pixel 7 emulation), 9 of 240 loads of `/about` failed before the fix. After it, 0 of 720 failed (240 on `/about`, 480 on `/`).
- **Decision:** `<main><Fragment key="page">{children}</Fragment></main>` in `src/app/(public)/layout.tsx`. A keyed Fragment is a real fiber; React and the RSC serializer only flatten unkeyed ones. The pause and replay now happen on the Fragment, which owns no DOM node. It adds no markup and no JavaScript.
- **Alternative rejected:** `<Suspense>` around `{children}` also fixed the race, but it lets Next stream the shell before the page resolves. `notFound()` then answered 200 instead of 404 (soft 404s for unknown slugs, tags and pages), and page content hydrated in a later, low-priority pass. The search e2e test lost its typed query as a result.
- **Revisit:** after upgrading Next or React, remove the Fragment and repeat the random-delay check (see `docs/PERFORMANCE_REPORT.md`). The admin shell (`src/app/(admin)/admin-layout-client.tsx`) has the same `<main>{children}</main>` shape; it is untested here because that needs Clerk keys.

### ADR-016 — Phone pages generated from structured data

- **Context:** the site needs one rich page per phone, in the spirit of "product specifications" infographics, generated from what an editor types into the admin: brand, model, specifications and the rest. It competes with Indian phone sites (91mobiles, Gadgets360, GSMArena, PhoneArena) on "price in India" and "specs" searches. Posts are free-form HTML. A phone page instead needs structured values (sizes, cameras, variants, prices, scores) that drive spec tiles, the spec table, structured data, the share image and listings.
- **Decision:**
  - **Data:** two additive tables, `Phone` and `PhoneReview` (ADR-020).
    - Fixed columns hold what is filtered or sorted (slug, brand, status, launch date, from-price, score).
    - JSON columns hold the spec sheet, variants, colours, stores and sub-scores.
    - Writes are validated by `phoneInputSchema`. Reads go through tolerant per-section readers (`readStored*`), so one malformed section never blanks a page.
  - **Routes:**
    - `/phones`, `/phones/page/N`, `/phones/brand/<brand>` and `/phones/<slug>`. `brand` and `page` are reserved slugs.
    - The admin is at `/dashboard/phones`, inside the existing Clerk middleware, admin CSP and `Disallow: /dashboard`. `(admin)/phones` would collide with the public route.
  - **Rendering:** as ADR-003, static generation plus hourly ISR, with cache tags `phones` and `phone:<slug>`. Saving a phone purges those tags through `revalidatePhoneContent()`.
  - **Renames:** when a published phone's slug changes, the old slug is kept in `previousSlugs`, and the old URL answers 308 to the new one.
  - **Saving:** a save sends the `updatedAt` the form loaded, and the write only succeeds if the row still has it. A tab holding an older copy can't overwrite newer changes. Prices are whole rupees.
  - **Draft preview:** an admin-only route handler (`/api/phones/preview?id=…`) enables Next's draft mode. The same static page then renders the unpublished phone uncached, with `noindex` and a "Draft preview" banner. In Next 15.5, calling `draftMode()` during prerender does not make a page dynamic. The banner's exit link (`?exit=1`) skips the middleware's sign-in check, so a browser whose session has ended can still leave draft mode.
  - **Missing tables:** listings show an empty state and the admin shows the "run `npx prisma db push`" alert, as ADR-012 does.
  - **AI fill:** "Fill with AI" in the admin extracts only the facts stated in pasted text into the form fields (Gemini structured output, validated section by section). It never saves, and never writes review copy. When Google rejects the API key, the editor is told to check `GEMINI_API_KEY` instead of being asked to try again.
- **Honest content:** derived copy (headline band, key-spec tiles, quick answers, meta description) is computed from the editor's data by pure, unit-tested functions in `src/lib/phones/format.ts`. Nothing is invented. A phone whose launch date is still ahead is described as launching, never as launched. Retailer links are entered by hand and marked `rel="sponsored nofollow noopener"`.
- **Affiliate links (Amazon):** `src/lib/phones/affiliate.ts` keeps the Associates programme's rules. The site's tracking ID (`AMAZON_ASSOCIATE_TAG`) is added as `tag=` to amazon.in links when a page renders, never stored, so changing it re-tags every page. The admin refuses a pasted link that already carries a tag (it would credit someone else), takes a bare ASIN, and saves Amazon links in canonical form (`/dp/ASIN`, the name slug, `/ref=` segment and tracking parameters dropped; the chosen variation and seller kept). Amazon allows a price only from its Product Advertising API and under a day old, so an Amazon link never shows one: the write schema refuses it, the stored-row reader drops it, and the link says "Check price on Amazon". The required statement ("As an Amazon Associate we earn from qualifying purchases") appears with the links and on the terms page, and the hero shows a "Check price on Amazon" button when an Amazon link exists. Links go straight to Amazon: no redirect through the site.
- **Production database:** Neon has the `Phone` and `PhoneReview` tables and matches the schema (checked with `prisma migrate diff` and `prisma db push` on 2026-12-11). A new database needs `npx prisma db push` before its first deploy, because the build pre-renders phone pages from it.
- **Limitation:** prices are entered by hand; there is no price feed, so Amazon links show no price at all (roadmap: PA-API sync). The title claims a month only when the editor sets "prices checked on" (ADR-019).

### ADR-017 — One stylesheet per area, and `tokens.css`

- **Context:**
  - Every page loads the root layout's stylesheet. Next merges a page's CSS into one file only up to 100 KB (102,400 B). Past that, the font CSS ships as a second render-blocking file. That measured as FCP 0.91 → 1.21 s (ADR-011 work) and fails the e2e "one render-blocking stylesheet" test.
  - The sheet was 98.5 KB before the phone work, and the phone pages add many new utilities.
  - Separately, Tailwind's automatic source detection was scanning `docs/` and the agent skill files in `.agents/`, which pushed the sheet to 103 KB on its own.
- **Rejected: route sheets.**
  - The first design gave `/phones/**` its own `phones.css`, and the phone admin its own `phone-admin.css`. Each generated only its own folders' utilities, on top of the global sheet.
  - The e2e suite caught the flaw. Each sheet sorts only its own utilities, so a base class repeated in the later sheet (`hidden`, `grid`) beat a responsive variant in the earlier one (`md:flex`, `md:hidden`). On phone pages, the header's desktop navigation vanished and the mobile menu button showed.
  - React keeps a stylesheet loaded after a client-side navigation, so the damage followed the reader to every page they visited next.
  - Rule learned: every element must find all its classes in one sheet.
- **Decision:**
  - `@import 'tailwindcss' source('../')` limits scanning to `src/`.
  - Design tokens, custom variants (`theme-dark`, `js`) and custom utilities live in `src/app/tokens.css`.
  - `globals.css` (root layout, every page) is the complete sheet for the public site, phone pages included.
    - It imports the phone partials (`src/components/phones/*/*.css`).
    - It excludes admin-only files with `@source not`: the `(admin)` group, `components/admin`, `TiptapEditor`, `AffiliateHelper`, `PostList`, the unused `background-gradient-animation`, and the `components/ui` files the public site doesn't use, one by one. The public drafts preview uses `badge` and `skeleton`, and an `@source` can't re-include a file inside an excluded folder.
    - It drops tw-animate-css, which no public page uses.
  - The admin layout loads `src/app/(admin)/admin.css` on top of it.
    - It `@reference`s `tailwindcss` and `tokens.css`, imports `tailwindcss/utilities` with `source(none)`, and generates every utility used anywhere in `src/`, with tw-animate-css and the typography plugin.
    - Being later and complete, it supplies every class of every element on an admin page. That includes a public page reached from the admin by the back button or the sign-out redirect, while the admin sheet is still loaded.
- **Consequences, measured (production build):**
  - Every public page, phone pages included, loads one stylesheet: 91.5 KB (17.1 KB gzip).
    - Phone pages used to load 92.6 + 40.7 KB in two files.
    - Blog pages shrank from 92.6 KB, because the admin's classes left.
  - Admin pages load the global sheet plus the 106.5 KB (16.9 KB gzip) admin sheet.
  - The e2e suite checks one stylesheet on blog and phone pages, and the header's desktop layout after leaving a phone page.
- **Rules:**
  - Never give a public route a second utilities sheet.
  - Keep admin-only markup in the excluded folders, or it lands in every public page's sheet.
  - `animate-in` and other tw-animate classes work only in the admin.

### ADR-018 — Scroll motion (GSAP) and a 3D turntable (three.js) on phone pages

- **Context:** the phone pages should feel like an animated product launch page: scroll reveals, counting numbers, a scroll story and a rotatable phone. ADR-010 (CSS motion only) and ADR-014 (three.js rejected as too heavy) still hold for the rest of the site. The budgets are unchanged: first-load JS ≤ 150 KB gzip per public route, LCP ≤ 2.0 s, TBT ≤ 200 ms and CLS ≤ 0.1 in Lighthouse CI.
- **Decision:**
  - **Progressive enhancement:** the server renders every section in its final state, so the page is complete without JS. Motion never touches the H1, the hero image or anything above the fold at load. It animates only opacity and transform.
  - **Motion contract:** sections opt in with data attributes (`data-reveal`, `data-reveal-stagger`, `data-countup`, `data-draw`, `data-grow`; `src/components/phones/motion/contract.ts`).
  - **GSAP:**
    - `PhoneMotion` imports GSAP and ScrollTrigger with dynamic `import()` on the reader's first scroll, pointer or key event.
    - It builds animations inside `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`, so reduced motion builds nothing. It reverts everything on unmount.
  - **Scroll story:** a CSS `position: sticky` plate beside chapters, scrubbed by ScrollTrigger. There is no pinning and no scroll hijacking, and the layout is final before first paint (CLS 0).
  - **3D turntable:**
    - three.js loads only after the reader has interacted with the page and the viewer is near the viewport, so it never loads in Lighthouse or for readers who don't scroll. With Save-Data on, the reader gets a "Load 3D view" button instead; without WebGL, the static SVG phone stays.
    - The model is procedural: no brand marks, and no model file, which the public CSP (`connect-src 'self'`) would block anyway.
    - Rendering: pixel ratio capped at 1.5, frames only while something moves, paused offscreen and in background tabs, and everything disposed on unmount.
    - Controls: a "Rotate" range input, Front/Back buttons, Pause, and colour swatches as a radio group.
  - **No-JS layout:** the theme script now also sets `html[data-js]`; the `js:` variant styles the scripted layout, so readers without JS get a static layout.
- **Bundle, measured (production build, gzip):**
  - A phone page's first-load JS is 123 KB (budget 150), the most of any public route.
  - On the reader's first scroll, pointer or key event: GSAP with its CSS plugin 28.2 KB, ScrollTrigger 17.5 KB and the motion runtime 3.6 KB.
  - After an interaction, when the 3D viewer comes near: three.js 145.3 KB and the scene 5.8 KB. Lighthouse never loads them.
  - Lighthouse 13 mobile, median of 5 runs: 100 in all four categories; LCP 1.09 s, TBT 29 ms, CLS 0.002 (docs/PERFORMANCE_REPORT.md).
- **Alternatives rejected:**
  - ScrollSmoother and Lenis: they hijack scroll.
  - OrbitControls: extra weight, and it fights vertical page scrolling on touch.
  - A GLB/Draco model: CSP, weight and licensing.
  - `@gsap/react`: a dependency for a hook this code writes in a few lines.

### ADR-019 — Phone SEO: titles, structured data, share images

- **Context:** competitors rank with "Price in India, Specs & Review" titles, product rich results (stars), breadcrumbs and large image previews. Google's documentation (checked 10 Dec 2026) sets these rules:
  - A Product snippet needs `review`, `aggregateRating` or `offers`.
  - A review rated out of 10 must state `bestRating: 10`.
  - Pros and cons (`positiveNotes`/`negativeNotes`) are for editorial reviews only, need at least two statements, and must be visible on the page.
  - `aggregateRating` must come from reviews collected and shown on the site.
  - `AggregateOffer` is for real store prices, not variants.
  - FAQ rich results ended on 7 May 2026.
- **Decision:**
  - **Title:** `{Phone} Price in India ({Mon YYYY}), Specs & Review`. The month appears only when the editor records when prices were checked, and the page shows that date with the prices, so the title never claims freshness it lacks. The editor can override the title and description.
  - **Structured data:** `Product` with `brand`, images (1:1, 4:3 and 16:9 pads of the photo) and `releaseDate`. It nests the editor's `Review` (out of 10, with pros and cons as `ItemList`s when there are at least two). `aggregateRating` comes only from approved reader reviews shown on the page. `AggregateOffer` comes only from retailer prices, never from launch prices. The `Product` node is emitted only when it carries at least one of the three, because Google flags a Product without them; a spec-only page gets just the `BreadcrumbList`, which always matches the visible trail.
  - **Quick answers:** plain content, with no FAQPage markup.
  - **Share image:** each phone gets a generated 1200×630 card unless the editor sets one. The card URL of an unknown or unpublished phone redirects to the site-wide card. Site-wide, pages that set `openGraph` now keep `og:site_name`, `og:locale` and `og:type` (a page-level `openGraph` replaces the layout's in Next 15).
  - **Sitemap:** lists `/phones`, brand hubs and every published, indexable phone with its own `lastModified` and image. Drafts and `noindex` phones are excluded, and `&` in image URLs is escaped (Next 15.5 does not escape it).
  - **Robots:** `max-image-preview:large`.
- **Limitation:** markup makes a page eligible for rich results; it does not guarantee them or a ranking. Ranking needs original reviews, photos and links. Validate pages with Google's Rich Results Test after deploying.

### ADR-020 — Moderated reader reviews

- **Context:** reader ratings make the page more useful and are the only valid source of `aggregateRating` (ADR-019). Public text input brings spam, abuse, XSS and personal-data risks.
- **Decision:**
  - **Submission:** the review form posts to a Server Action, as the contact form does (ADR-012): a honeypot, Zod (`readerReviewInputSchema`), per-client and global rate limits (ADR-007), and the phone must be published. Each review is stored as `pending`. The form works without JavaScript. If a send fails (network, server error, or a deploy that replaced the action), the form keeps the reader's text and says what to do.
  - **Client key:** the rate limits key each client by the `X-Forwarded-For` entry that `TRUSTED_PROXY_HOPS` proxies place from the right (default 1), so a client can't pick its key by sending its own header. IPv6 addresses are keyed by their /64 (`src/lib/client-address.ts`). The contact form uses the same key.
  - **Moderation:** editors approve, reject or delete reviews at `/dashboard/reviews`. Only approved reviews are shown and counted. Approving, or changing an approved review, purges the phone's page.
  - **Privacy and safety:** no email or IP is stored, and logs carry no personal data. Review text is rendered as plain text, never HTML.
- **Limitation:** rate limits are per server instance (ADR-007), and nobody is notified of new reviews; check `/dashboard/reviews`. The local seed adds sample reader reviews only when `DATABASE_URL` points at localhost.

### ADR-021 — Laptop pages: one device table with a `kind`, kind-specific spec layers

- **Context:** the site needs laptop pages built like the phone pages (ADR-016 to ADR-020): a generated, animated page per laptop at `/laptops/<slug>`, listings and brand hubs, an editorial review, moderated reader reviews, the same technical SEO, share cards and affiliate rules, and an admin at `/dashboard/laptops` where the editor types brand and model, pastes a spec sheet, presses "Fill with AI" and publishes. Every phone URL and behaviour must stay as it is, and the production database (Neon) must not lose data. Three shapes were weighed:
  1. **A `kind` on the existing tables, shared plumbing, kind-specific spec layers** (chosen).
  2. **A clean duplicate:** `Laptop` and `LaptopReview` tables and a copy of every phone module with the noun changed. Zero risk to phones, but reader reviews would live in two tables: one moderation queue would have to page across both, the review form's Server Action would need a second table, and every later fix to the shared plumbing (slug redirects, stale-copy saves, draft preview, cache purges, the Amazon rules) would have to be made twice.
  3. **A rename to `Device`:** the clean name, but every `prisma.phone` call, type and test changes for no behaviour gain, and `@@map` would only hide the churn in the Prisma layer.
- **Decision:**
  - **Data:** `Phone` gains `kind DeviceKind @default(PHONE)` (`enum DeviceKind { PHONE, LAPTOP }`); the two listing indexes gain `kind` as their leading column. The `Phone` and `PhoneReview` table and model names stay: a laptop is a row with `kind = LAPTOP`, and `PhoneReview.phoneId` points at a row of either kind. `slug` stays unique across both kinds, so no row can ever be reached under two URLs; the admin reports a clash as "that URL is already used". The change is additive: `npx prisma db push` adds the enum, the column (existing rows become `PHONE`) and the indexes, and touches no data. It has been applied to the local database only; Neon needs it once before the next deploy (see §7), and the build pre-renders laptop pages from it.
  - **URLs:** `/laptops`, `/laptops/page/N`, `/laptops/brand/<brand>`, `/laptops/<slug>` and `/laptops/<slug>/opengraph-image`; the admin at `/dashboard/laptops`; the draft preview stays at `/api/phones/preview` and now opens the page of either kind. `brand` and `page` are reserved slugs for laptops too.
  - **Shared core, `src/lib/devices/`:** everything that does not depend on what the device is lives here and is parameterised by `kind`: the kind registry (nouns, paths, cache tags), the public query factory (`createDeviceQueries`: cached reads, slug redirects, brand hubs, related devices, index entries), the admin write helpers (slug history, `publishedAt`, JSON pruning, `priceFrom`), the zod primitives and the input-schema builder, number, date, price and score formatting, the `Product` / `BreadcrumbList` / metadata builders with ADR-019's rules, and the AI client, JSON reading and section-by-section validation. `src/lib/phones/*` keeps every export it had, now mostly re-exported from the core, so phone pages, actions and tests are unchanged.
  - **Kind layers:** `src/lib/laptops/*` mirrors `src/lib/phones/*` and holds only what differs: the spec groups (processor, graphics, memory and storage, display, battery and charging, ports and connectivity, keyboard and input, build and weight, software, audio and webcam), their zod schema and stored-JSON readers, the derived copy (key line, key-spec tiles, spec table, auto headline, quick answers, title and description), the laptop sub-scores (keyboard replaces camera), configurations (RAM and storage plus an optional processor and graphics line, since laptops are sold by chip as well as by memory), the Gemini answer schema and prompt, and the drawing geometry.
  - **What is shared on the page, unchanged or widened by a prop:** `SectionNav`, `Section`, `Stars`, `Countup`, the motion runtime (ADR-018), `PricesSection` (takes the variant label), `SpecsSection`, `ReviewSection` (takes the sub-score list), `QuickAnswers`, `ReaderReviews` with its form and Server Action (the action checks the published row whatever its kind), `DraftBanner` (takes the exit link), `BrandChips` and the key-spec tile grid (`KeySpecTiles`). **What branches per kind:** the drawn device (`LaptopIllustration`: a generic laptop, lid open, front and side, in any colour, no brand marks), the hero (`LaptopHero`: no camera bubbles; the stage carries figure bubbles for RAM, battery watt-hours, weight and screen size), the story chapters (`LaptopStory`: display, processor, graphics, battery, design, with marks drawn on the laptop and the side view for the design chapter), the key-spec tiles, the quick answers, the auto headline, the cards and listings, the share card's drawn device, and the AI prompt.
  - **Admin:** `/dashboard/laptops` has its own form model (field registry, draft, payload, previews, AI merge) and field sections, because the phone form model is typed by the phone spec groups and carries a camera list that laptops do not have; its generic helpers (ids, slugs, dates, numbers, row keys, button labels, AI status copy) are imported from the phone form model rather than copied. The form shell, Quick fill, the delete button and the field primitives are shared with props for the action, the noun and the paths. The reader-review queue at `/dashboard/reviews` lists both kinds, says which is which and links to the right public page and editor; moderating a review purges the pages of its own kind.
  - **Home, sitemap, navigation:** the home page gets a "Latest laptops" strip under the phones strip; the sitemap lists `/laptops`, its archive pages, brand hubs and every published, indexable laptop with its image; "Laptops" joins the header and footer navigation.
  - **3D viewer:** stays phone-only in this pass. The laptop design section shows the drawn side view with the build facts and the ports instead; a laptop scene would reuse `PhoneViewer`'s stage states and lazy loading (ADR-018).
- **Consequences:**
  - Every phone query now filters on `kind = PHONE`; without it laptops would appear in `/phones`. The phone e2e suite guards this.
  - One review table, one moderation queue, one review action, one preview route and one revalidation path serve both kinds; a third kind (tablets) adds a kind layer and a drawing, not plumbing.
  - The public stylesheet gains the laptop partials and the laptop components' utilities; they reuse the phone components' class vocabulary so the sheet stays under Next's 100 KB single-file limit (ADR-017).
  - Two things are duplicated by choice and listed in §15: the admin form shell (`LaptopForm` mirrors `PhoneForm`) and the form model's list and section bookkeeping. The admin has no automated browser coverage (Clerk), so the phone form was left byte-for-byte alone rather than refactored into a shared `DeviceForm` that could not be verified end to end here.
- **Honest content, as for phones:** every derived line (headline band, tiles, quick answers, description, chapters) is computed from the editor's fields by pure, unit-tested functions in `src/lib/laptops/format.ts` and `src/components/laptops/story/chapters.ts`. Nothing is invented; a laptop whose launch date is ahead is "launching", never "launched". Amazon links follow ADR-016's rules through the same `affiliate.ts` and `AMAZON_ASSOCIATE_TAG`.

## 5. Data flow and rendering strategy

| Route                                                                                           | Rendering                                                                   | Cache-Control                                         | Data                                                                   | Purged by                     |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------- |
| `/` · `/page/[n]`                                                                               | SSG + ISR 1 h                                                               | `s-maxage=3600, stale-while-revalidate=86400`         | `getPublishedPostsPage`, `getTagsWithCounts`                           | `posts`, `tags`               |
| `/blog/[slug]`                                                                                  | SSG (all published) + ISR                                                   | same                                                  | `getPostBySlug`, `getRelatedPosts`                                     | `post:<slug>`, `posts`        |
| `/tags/[tagName]`                                                                               | SSG (all tags) + ISR                                                        | same                                                  | `getPostsByTag`                                                        | `posts`, `tags`               |
| `/topic` · `/about`                                                                             | Static / ISR                                                                | same                                                  | tag counts                                                             | `tags`                        |
| `/feed.xml` · `/sitemap.xml`                                                                    | ISR route handlers                                                          | `public, s-maxage=3600, …` / default                  | `getFeedPosts`, slugs                                                  | `posts`                       |
| `/phones` · `/phones/page/[n]`                                                                  | SSG (pages 1–5) + ISR                                                       | `s-maxage=3600, stale-while-revalidate=86400`         | `getPublishedPhonesPage`, `getPhoneBrands`                             | `phones`                      |
| `/phones/brand/[brand]`                                                                         | SSG (all brands) + ISR                                                      | same                                                  | `getBrandPhones`                                                       | `phones`                      |
| `/phones/[slug]`                                                                                | SSG (all published) + ISR; in draft mode, rendered per request and uncached | same                                                  | `getPhoneBySlug` (`getPhonePreview` in draft mode), `getRelatedPhones` | `phone:<slug>`, `phones`      |
| `/phones/[slug]/opengraph-image`                                                                | ISR                                                                         | `public, s-maxage=3600, stale-while-revalidate=86400` | `getPhoneBySlug`                                                       | `phone:<slug>`, `phones`      |
| `/laptops`, `/laptops/page/[n]`, `/laptops/brand/[brand]`, `/laptops/[slug]` and its share card | As the phone routes (ADR-021)                                               | same                                                  | `src/lib/laptops/data.ts` (the same queries bound to `kind = LAPTOP`)  | `laptop:<slug>`, `laptops`    |
| `/preview`                                                                                      | Static shell, client reads `localStorage`                                   | default                                               | none                                                                   | —                             |
| Admin pages                                                                                     | Dynamic (cookies)                                                           | `private, no-store`                                   | Prisma direct                                                          | `revalidatePath` after writes |
| `/api/posts`                                                                                    | Dynamic                                                                     | `private, no-store`                                   | Prisma direct                                                          | —                             |
| `/api/phones/preview`                                                                           | Dynamic, admin only                                                         | `private, no-store`                                   | Prisma direct; turns Next's draft mode on or off                       | —                             |

**Write path:** form → Server Action → `getAdminSession()` → Zod → `sanitizePostHtml` → Prisma → `revalidatePublicContent(slugs)` (only when the post is or was published) → `revalidateAdminViews()`.

**Phone write path (ADR-016):** phone form → `savePhoneAction` → `getAdminSession()` → `phoneInputSchema` → `sanitizePostHtml` (review text) → Prisma → `revalidatePhoneContent([old slug, new slug])` → `revalidatePhoneAdminViews()`. Laptops follow the same path through `saveLaptopAction`, `laptopInputSchema` and `revalidateLaptopContent` (ADR-021). Moderating a reader review purges the pages of the device's own kind only when the change touches an approved review, the only kind the public page shows (ADR-020).

**Prefetching:** public links render with `prefetch={false}` and prefetch on `mouseenter`, `focus` or `touchstart` (`HoverPrefetchLink`). This keeps viewport-wide prefetch traffic off mobile data while keeping navigation instant.

## 6. HTTP surface

**Public (GET, cacheable):** `/`, `/page/{n}`, `/blog/{slug}`, `/tags/{tag}`, `/topic`, `/about`, `/contact`, `/terms`, `/privacy`, `/feed.xml` (RSS 2.0 with `content:encoded`), `/sitemap.xml`, `/robots.txt`, `/opengraph-image` (1200×630 PNG). Phones: `/phones`, `/phones/page/{n}`, `/phones/brand/{brand}`, `/phones/{slug}` (a renamed phone's old slug answers 308) and `/phones/{slug}/opengraph-image` (1200×630 PNG; an unknown or unpublished slug redirects to the site-wide card). Laptops: the same five routes under `/laptops` (ADR-021). Unknown slugs, tags and pages return a real **404**; a laptop's slug is a 404 under `/phones` and the other way round.

**Public (dynamic, `noindex`, disallowed in robots.txt):** `/search?q=`, a case-insensitive match on title, description, body and tag names (`searchPosts`, at most 30 results, title matches first).

**Public Server Actions:**

- `sendContactMessage` (`src/app/(public)/contact/actions.ts`): Zod + honeypot + per-client and global rate limits (ADR-012).
- `submitReaderReview` (`src/components/phones/reviews/actions.ts`): Zod + honeypot + per-client and global rate limits, published phones and laptops only (one table, ADR-021). Reviews are stored as pending until an editor approves them (ADR-020).

Both key their per-client limit on the trusted `X-Forwarded-For` entry (`src/lib/client-address.ts`, `TRUSTED_PROXY_HOPS` in §12).

**Draft preview** (`GET /api/phones/preview`, `private, no-store`): `?id=<uuid>` turns Next's draft mode on for an admin and redirects to the phone or laptop page by the row's kind (signed out → `/sign-in`, not an admin → 403). `?exit=1` turns it off for anyone and sends an admin to `/dashboard/phones`, or to `/dashboard/laptops` with `&kind=LAPTOP` (ADR-016, ADR-021).

**Admin JSON API** (full contract in [`docs/openapi.yaml`](docs/openapi.yaml)):

| Method | Path                                | Auth  | Success                  | Errors                                                    |
| ------ | ----------------------------------- | ----- | ------------------------ | --------------------------------------------------------- |
| GET    | `/api/posts?limit=20&cursor=<uuid>` | admin | 200 `{data, nextCursor}` | 400 bad cursor, 401, 500                                  |
| POST   | `/api/posts`                        | admin | 201 + `Location`         | 400 bad JSON, 401, 422 `{fields}`, 429 `Retry-After`, 500 |

**Server Actions** (`src/app/(admin)/posts/actions.ts`, `tags/actions.ts`, `dashboard/phones/actions.ts`, `dashboard/reviews/actions.ts`). Each one is a public POST endpoint and re-checks auth itself:

| Action                                                                                                          | Input                                                   | Guard                                                   |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------- |
| `createPostAction` / `updatePostAction`                                                                         | `FormData` → `postInputSchema`                          | admin + Zod + sanitize                                  |
| `deletePostAction`                                                                                              | uuid                                                    | admin + uuid                                            |
| `uploadImageAction`                                                                                             | image ≤ 5 MB, JPEG/PNG/WebP/AVIF/GIF                    | admin + rate limit + type/size                          |
| `generateMetaDescriptionAction`, `suggestTagsAction`, `generateArticleAction`, `generateAffiliateContentAction` | text, https link                                        | admin + rate limit + Zod                                |
| tag create / rename / delete                                                                                    | `tagNameSchema`, uuid                                   | admin + Zod                                             |
| `setMessageReadAction`, `deleteMessageAction` (`/messages`)                                                     | uuid                                                    | admin + uuid                                            |
| `savePhoneAction` (`/dashboard/phones`)                                                                         | phone form → `phoneInputSchema`, the loaded `updatedAt` | admin + Zod + sanitize (review HTML) + stale-copy check |
| `deletePhoneAction`                                                                                             | uuid                                                    | admin + uuid                                            |
| `fillPhoneWithAiAction`                                                                                         | pasted spec text                                        | admin + rate limit + Zod                                |
| `saveLaptopAction`, `deleteLaptopAction`, `fillLaptopWithAiAction` (`/dashboard/laptops`)                       | as the phone actions, with `laptopInputSchema`          | the same guards (ADR-021)                               |
| `setReaderReviewStatusAction`, `deleteReaderReviewAction` (`/dashboard/reviews`)                                | `FormData`: uuid, status                                | admin + Zod                                             |

## 7. Database

```prisma
model Post {
  id              String   @id @default(uuid())
  title           String
  slug            String   @unique
  content         String          // sanitized HTML
  imageUrl        String?
  published       Boolean  @default(false)
  metaDescription String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  tags            Tag[]
  @@index([published, createdAt(sort: Desc)])
}
model Tag {
  id    String @id @default(uuid())
  name  String @unique
  posts Post[]   // implicit join table _PostToTag
}
model ContactMessage {          // ADR-012
  id        String   @id @default(uuid())
  name      String
  email     String
  topic     String          // key of CONTACT_TOPICS (src/lib/contact.ts)
  message   String
  read      Boolean  @default(false)
  createdAt DateTime @default(now())
  @@index([createdAt(sort: Desc)])
}
enum DeviceKind { PHONE LAPTOP }   // ADR-021
model Phone {                   // ADR-016; a laptop is a row with kind LAPTOP (ADR-021)
  id              String    @id @default(uuid())
  kind            DeviceKind @default(PHONE)
  slug            String    @unique                // unique across both kinds
  previousSlugs   String[]  @default([])   // old URLs answer 308
  brand           String
  brandSlug       String                   // /phones/brand/<brandSlug>
  model           String
  tagline         String?
  published       Boolean   @default(false)
  publishedAt     DateTime?                // set on first publish
  launchDate      DateTime?
  imageUrl        String?                  // Cloudinary photo; a drawn phone when empty
  imageAlt        String?
  palette         String    @default("graphite")
  headline        String?                  // poster band; derived from the specs when empty
  specs           Json      @default("{}") // PhoneSpecs or LaptopSpecs, by kind (src/lib/{phones,laptops}/types.ts)
  variants        Json      @default("[]") // RAM, storage, launch price; laptops may add a processor and graphics
  colors          Json      @default("[]")
  stores          Json      @default("[]") // retailer links and prices
  priceFrom       Int?                     // lowest variant or store price, in rupees
  priceUpdatedAt  DateTime?
  score           Float?                   // editor's score, 1–10
  subScores       Json      @default("{}")
  verdict         String?
  pros            String[]  @default([])
  cons            String[]  @default([])
  reviewHtml      String?                  // sanitized HTML
  reviewer        String?
  metaTitle       String?
  metaDescription String?
  ogImageUrl      String?
  noindex         Boolean   @default(false)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  readerReviews   PhoneReview[]
  @@index([kind, published, launchDate(sort: Desc)])
  @@index([kind, brandSlug, published])
}
model PhoneReview {             // ADR-020; reviews of phones and laptops alike
  id        String   @id @default(uuid())
  phoneId   String                 // a Phone row of either kind
  phone     Phone    @relation(fields: [phoneId], references: [id], onDelete: Cascade)
  name      String
  rating    Int                // 1–5
  title     String?
  body      String             // plain text
  status    String   @default("pending")   // pending | approved | rejected
  createdAt DateTime @default(now())
  @@index([phoneId, status, createdAt(sort: Desc)])
  @@index([status, createdAt(sort: Desc)])
}
```

- **Device JSON columns:** `specs`, `variants`, `colors`, `stores` and `subScores` are validated by `phoneInputSchema` or `laptopInputSchema` on write, by the row's kind. They are read back by per-section readers (`readStored*` in `src/lib/phones/schema.ts` and `src/lib/laptops/schema.ts`), so one malformed section is dropped instead of breaking the page, and a phone-shaped section in a laptop row is simply ignored.
- **`kind` (ADR-021):** added on 2026-12-12 to the local database only. Neon still needs `npx prisma db push` once (it adds the enum, the column with its default, and replaces the two listing indexes with ones led by `kind`; no row changes). Until then, a server reading Neon fails every phone and laptop query with "column `Phone.kind` does not exist", because every query now filters on the kind. The SQL `prisma migrate diff --from-url <neon> --to-schema-datamodel prisma/schema.prisma --script` prints is: `CREATE TYPE "DeviceKind" AS ENUM ('PHONE', 'LAPTOP'); DROP INDEX "Phone_brandSlug_published_idx"; DROP INDEX "Phone_published_launchDate_idx"; ALTER TABLE "Phone" ADD COLUMN "kind" "DeviceKind" NOT NULL DEFAULT 'PHONE'; CREATE INDEX "Phone_kind_published_launchDate_idx" ON "Phone"("kind", "published", "launchDate" DESC); CREATE INDEX "Phone_kind_brandSlug_published_idx" ON "Phone"("kind", "brandSlug", "published");`.
- **Index:** every public query is `WHERE published = true ORDER BY "createdAt" DESC LIMIT n`. Without the composite index Postgres scans and sorts the table. Apply it with `npx prisma db push`; it is additive and non-blocking at this table size.
- **Migrations:** the project has no migration history (it was built with `db push`). To adopt `prisma migrate`, run `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/0_init/migration.sql`, then `prisma migrate resolve --applied 0_init` against production, and use `migrate deploy` from then on.
- **Query shape:** list queries `select` only card fields (never `content`), and tag counts use a filtered `_count` (published only).

## 8. Performance baseline and optimization plan

Baseline: production build of the original code, local Postgres, Lighthouse 13 mobile (simulated slow 4G, 4× CPU), median of 3 runs.

| Page                                      | Perf | LCP    | TBT   | CLS | JS transferred | Images       | SEO |
| ----------------------------------------- | ---- | ------ | ----- | --- | -------------- | ------------ | --- |
| `/`                                       | 90   | 3.46 s | 66 ms | 0   | 530 KB         | 260 KB       | 82  |
| `/blog/what-actually-moves-lcp-on-mobile` | 91   | 3.22 s | 35 ms | 0   | 487 KB         | **3 142 KB** | 100 |
| `/tags/react`                             | 91   | 3.24 s | 65 ms | 0   | 529 KB         | 175 KB       | 82  |

**Top 5 bottlenecks → fix → expected win**

| #   | Bottleneck (evidence)                                                                                                     | Fix                                                             | Expected impact                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------- |
| 1   | Clerk on every page: 310 KB JS, handshake redirects (Lighthouse "redirects" −1.75 s), dynamic rendering                   | ADR-002                                                         | −300 KB JS; LCP −1 to −1.7 s; static pages possible |
| 2   | Home and tag pages dynamic + `no-store`; 88 KB HTML because full post bodies were serialized into client `PostCard` props | ADR-003, server-component cards, list queries without `content` | TTFB = CDN hit; HTML −25 %                          |
| 3   | 3.1 MB in-article image; `fill` images without `sizes`                                                                    | ADR-004                                                         | Article image bytes −95 %+                          |
| 4   | Client components + framer-motion on reader pages; 188 KiB unused JS                                                      | ADR-010                                                         | First-load JS 157 → ≈110 KB gzip                    |
| 5   | No `<title>` or meta description on home/tags (SEO 82); bf-cache blocked (3 reasons, from `no-store` and Clerk)           | Metadata API, canonical, JSON-LD, static pages                  | SEO 100; instant back/forward                       |

**Measured result** (Lighthouse mobile, median of 5): Performance 90–91 → **99–100**; LCP 3.22–3.46 s → **0.91–1.99 s**; TBT ≤ 66 → **14 ms**; JS downloaded 530 → **124 KB**; article images 3 142 → **121 KB**; SEO 82 → **100**. Per-fix attribution and raw data are in [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md).

## 9. Security checklist

| Control                                                                                                 | Status                                                   | Where                                                                                 |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Admin routes require a session (`auth.protect()`)                                                       | ✅                                                       | `src/middleware.ts`                                                                   |
| Allow-list of admin user IDs, fails closed in production                                                | ✅                                                       | `lib/admin-policy.ts`, `lib/auth.ts`                                                  |
| Every Server Action and API handler re-checks admin                                                     | ✅                                                       | `getAdminSession()` first line                                                        |
| Admin pages re-check (layouts are skipped on client navigations)                                        | ✅                                                       | `requireAdminPage()`                                                                  |
| Input validation on every write (Zod)                                                                   | ✅                                                       | `lib/validation.ts`                                                                   |
| Stored XSS: HTML allow-list on write and render                                                         | ✅                                                       | `lib/sanitize.ts`                                                                     |
| JSON-LD `</script>` breakout escaped                                                                    | ✅                                                       | `serializeJsonLd`                                                                     |
| Secrets server-only; no `NEXT_PUBLIC_*` secrets                                                         | ✅ (legacy names accepted with warning)                  | `lib/env.ts`                                                                          |
| Env validated at boot                                                                                   | ✅                                                       | `instrumentation.ts`                                                                  |
| Rate limits on AI, upload, API                                                                          | ✅ (per instance)                                        | `lib/rate-limit.ts`                                                                   |
| Upload type/size limits (5 MB; body limit 6 MB)                                                         | ✅                                                       | `uploadImageAction`, `next.config.ts`                                                 |
| CSP, HSTS (2 y, preload), nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP   | ✅                                                       | `next.config.ts`                                                                      |
| `X-Powered-By` removed                                                                                  | ✅                                                       | `poweredByHeader: false`                                                              |
| Admin and preview `noindex`                                                                             | ✅                                                       | metadata + `X-Robots-Tag`                                                             |
| Affiliate links `rel="sponsored nofollow noopener"`                                                     | ✅                                                       | `generateAffiliateContentAction`                                                      |
| Public test endpoint removed (`/test/gemini`)                                                           | ✅                                                       | —                                                                                     |
| Reader reviews: honeypot, Zod, rate limits, published phones only, moderated before display, plain text | ✅                                                       | `components/phones/reviews/actions.ts`, `lib/phones/moderation.ts`                    |
| Rate-limit keys from the trusted proxy entry, not the client-supplied left end of `X-Forwarded-For`     | ✅ (set `TRUSTED_PROXY_HOPS` behind more than one proxy) | `lib/client-address.ts`                                                               |
| Phone draft preview: admin-only to enter, anyone can leave; drafts render `noindex` and uncached        | ✅                                                       | `api/phones/preview/route.ts`, `middleware.ts`                                        |
| Phone saves refuse to overwrite newer changes                                                           | ✅                                                       | `savePhoneAction` (`updatedAt` check)                                                 |
| Retailer links on phone pages `rel="sponsored nofollow noopener"`                                       | ✅                                                       | `PricesSection`                                                                       |
| Dependency audit in CI                                                                                  | ⏳                                                       | add `npm audit --omit=dev --audit-level=high` once the current advisories are triaged |
| Rotate the Gemini key that was shipped to browsers                                                      | ❗ owner action                                          | Google AI Studio                                                                      |
| CSRF                                                                                                    | ✅                                                       | Server Actions check `Origin` against `Host`; the API needs a Clerk session token     |

## 10. SEO checklist

- ✅ Unique `<title>` (template `%s · My AI Blog`) and meta description on every page; article descriptions come from `metaDescription` or the opening text.
- ✅ Canonical URL on every indexable page (`metadataBase` + `alternates.canonical`).
- ✅ Open Graph and Twitter cards; articles use `og:type=article` with published/modified times and tags; default 1200×630 OG image.
- ✅ JSON-LD: `WebSite` (home), `BlogPosting` and `BreadcrumbList` (articles).
- ✅ `sitemap.xml` (posts with `lastModified`, tag pages, `/page/N`, `/topic`, `/about`) and `robots.txt` (admin, preview, API disallowed). The old sitemap listed the admin `/tags` URL.
- ✅ RSS 2.0 at `/feed.xml`, advertised with `<link rel="alternate">`.
- ✅ Real 404s for unknown content; 308 for moved pagination URLs.
- ✅ One `<h1>` per page (body h1s demoted); semantic `article`, `time datetime`, `nav`.
- ✅ Static HTML, so crawlers see full content without JS.
- ✅ Phone pages (ADR-019): title `{Phone} Price in India ({Mon YYYY}), Specs & Review`, with the month only when the page shows when prices were checked; a description built from the specs; a canonical URL; a generated 1200×630 share card per phone unless the editor sets one; `max-image-preview:large`.
- ✅ Phone JSON-LD: `Product` with the editor's `Review` (out of 10 with `bestRating: 10`; pros and cons only with at least two each), `aggregateRating` from approved reader reviews and `AggregateOffer` from store prices. The `Product` appears only when it carries at least one of the three. `BreadcrumbList` always. No `FAQPage`.
- ✅ The sitemap lists `/phones`, brand hubs and every published, indexable phone with `lastModified` and its image, and never a draft. A renamed phone's old URL answers 308.
- ✅ Laptop pages (ADR-021): the same title pattern, description, canonical, generated share card (a drawn laptop), `Product` and `BreadcrumbList` rules and sitemap entries as phones, under `/laptops`, with `Laptops` as the breadcrumb root.

## 11. Accessibility checklist (WCAG 2.2 AA)

- ✅ Skip link to `<main id="main" tabindex="-1">` (2.4.1).
- ✅ Visible `:focus-visible` outline on all interactive elements (2.4.7, 2.4.11).
- ✅ `--muted-foreground` darkened to meet 4.5:1 on the cream background (1.4.3).
- ✅ Decorative card images use `alt=""`; the stretched title link carries the accessible name (1.1.1, 2.4.4).
- ✅ Pagination: disabled controls are non-focusable `span`s; `aria-current="page"`; `rel=prev/next`.
- ✅ `prefers-reduced-motion` stops the float animation and smooth scrolling (2.3.3).
- ✅ Editor toolbar toggles have `aria-label` and `aria-pressed`; form fields have labels (4.1.2, 3.3.2).
- ✅ `lang="en"` and logical heading order (h1 → h2 for cards and sections).
- ✅ Target size: header, footer and pagination links are at least 28 px tall, comfortably above the 24×24 CSS px minimum (2.5.8).
- ✅ Dark theme: every text pair meets 4.5:1 and every control boundary 3:1 (table in `docs/DESIGN_SYSTEM.md`). The toggle is one button named "Dark theme" with `aria-pressed`. Lighthouse accessibility is 100 in both themes (1.4.3, 1.4.11, 4.1.2).
- ✅ Teardown: the drawing has a text alternative, parts are a list of `aria-pressed` buttons with an `aria-live` details panel, and the explode animation is skipped under reduced motion (1.1.1, 4.1.2, 2.3.3).
- ✅ Phone pages: the section nav marks the current section with `aria-current`, and a focused control scrolls clear of the two sticky bars (2.4.7, 2.4.11).
- ✅ Phone motion is an enhancement: every value is in the HTML, count-ups carry a screen-reader copy of the final value, and reduced motion builds no animation (1.3.1, 2.3.3).
- ✅ 3D viewer: Front and Back buttons, a Rotate range input and colour swatches as a radio group. Without WebGL, or after a lost context, the drawing stays and focus is kept (2.1.1, 4.1.2).
- ✅ Reader-review form: visible labels, the star rating as a radio group, `aria-invalid` errors with focus on the first one, and `role="status"` on success. A failed send keeps the typed text (3.3.1, 4.1.3).
- ✅ Laptop pages: the hero's figure bubbles are a list named "Key figures"; the profile drawing in the design section has a text alternative; the laptop story keeps the phone story's markup (every stat has a screen-reader copy). Lighthouse accessibility 100 (docs/PERFORMANCE_REPORT.md).
- ⏳ Manual screen-reader pass (NVDA + VoiceOver) on the editor and a phone or laptop page: not yet done.

## 12. Deployment and environment variables

| Variable                                             | Required    | Scope                       | Purpose                                                                   |
| ---------------------------------------------------- | ----------- | --------------------------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`                                       | yes         | server, build               | Postgres (Neon pooled host)                                               |
| `NEXT_PUBLIC_SITE_URL`                               | yes in prod | build                       | Canonical origin for metadata, sitemap, RSS                               |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`                  | for admin   | build + client (admin only) | Clerk                                                                     |
| `CLERK_SECRET_KEY`                                   | for admin   | server                      | Clerk                                                                     |
| `ADMIN_USER_IDS`                                     | yes in prod | server                      | Comma-separated Clerk user IDs; empty means nobody in production          |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | for uploads | server                      | Signed uploads                                                            |
| `CLOUDINARY_UPLOAD_FOLDER`                           | no          | server                      | Default `cms-ai-project`                                                  |
| `GEMINI_API_KEY` / `GEMINI_MODEL`                    | for AI      | server                      | Default model `gemini-2.5-flash`                                          |
| `AMAZON_ASSOCIATE_TAG`                               | no          | server                      | Associates tracking ID (e.g. `myblog-21`), added to amazon.in store links |
| `TRUSTED_PROXY_HOPS`                                 | no          | server                      | Proxies that append to `X-Forwarded-For` (1–10, default 1)                |
| `NEXT_OUTPUT=standalone`                             | Docker only | build                       | Standalone server bundle                                                  |

- **Vercel (recommended):** `vercel.json` pins functions to `pdx1` (Oregon), next to the Neon database in us-west-2. Every ISR re-render and admin query crosses the region boundary otherwise. The build needs `DATABASE_URL` because public pages pre-render.
- **Docker:** `Dockerfile` builds standalone output on `node:20-alpine` and runs as a non-root user. Put a CDN that honours `s-maxage` and `stale-while-revalidate` (Cloudflare, Fastly, CloudFront) in front. With more than one instance, configure a shared ISR cache handler and move rate limits to Redis (ADR-007).
- **Client addresses (`TRUSTED_PROXY_HOPS`):** the contact and review forms rate-limit each client by the `X-Forwarded-For` entry `TRUSTED_PROXY_HOPS` places from the right (default 1), and IPv6 clients by their /64 (`src/lib/client-address.ts`). Every proxy appends to that header, so only its right-hand end can be trusted. Vercel replaces the header with the address it saw and needs no setting. When self-hosting, set it to the number of entries your proxies append after the client's address. That is usually one per proxy: 1 for a CDN alone (Cloudflare, CloudFront, Fastly) or nginx alone, 2 for a CDN plus nginx. Some proxies append two: Google Cloud's external Application Load Balancer adds the client and its own address, so it alone needs 2. After deploying, check one request's `X-Forwarded-For` in the logs: the entry `TRUSTED_PROXY_HOPS` places from the right must be the visitor's address. The origin must accept traffic only from its proxy or CDN (a firewall that admits only the CDN's address ranges, or the container's port published on a private network rather than with a bare `docker run -p 3000:3000`): Next.js fills the header only when it is missing, so a client that reaches the app directly can write any address and get a fresh limit with every request. A value that is not a whole number from 1 to 10 is ignored with a warning in the logs, and 1 is used.

The step-by-step go-live checklist is in [`docs/PERFORMANCE_REPORT.md` → Deployment checklist](docs/PERFORMANCE_REPORT.md#deployment-checklist).

## 13. Testing strategy

| Layer       | Tool                                                                                                      | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Command                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static      | `tsc --noEmit`, ESLint (`no-explicit-any` error, explicit return types in `lib`/actions/routes), Prettier | Types, style                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `npm run typecheck && npm run lint && npm run format:check`                                                                                                                                                                                                                                                                                                                                    |
| Unit        | Vitest (582 tests)                                                                                        | content helpers, sanitizer (XSS cases), rate limiter, env parsing, admin policy, image loader and body-image rewriting, JSON-LD escaping, RSS, Zod schemas, theme head script, teardown data; phone formatting, story chapters, schema, SEO, admin form model, reader reviews, client address, share card; the device kind registry and the laptop formatting, schema, SEO, page parts, story, listings, share card and admin form model and actions                                               | `npm test`                                                                                                                                                                                                                                                                                                                                                                                     |
| E2E         | Playwright (Pixel 7 + desktop Chrome)                                                                     | home → article journey; SEO tags and JSON-LD; LCP image priority; body images lazy and sized; tag pages; pagination redirect; real 404s; skip link; security and cache headers; no Clerk or API key in public HTML; RSS, sitemap, robots; drafts hidden; admin API rejects anonymous callers; contact form, search, contents links, legal pages, mobile menu; theme default, toggle, persistence and survival of a client re-render; teardown; no hydration errors; one render-blocking stylesheet | `npm run build && npm run test:e2e`; phone pages: JSON-LD, share card, one stylesheet, focus clear of the sticky bars; reader reviews: send, failed sends, posting without JavaScript; laptop pages: listing, brand hubs, 404s, the page's sections and JSON-LD, share card, sitemap, headers and one stylesheet, the header link, the home strip, hydration, and that the two kinds never mix |
| Performance | bundle budget + Lighthouse CI                                                                             | first-load JS ≤ 150 KB gzip; Perf/A11y/SEO ≥ 95; LCP < 2 s; TBT < 200 ms; CLS < 0.1; script ≤ 150 KB; fonts ≤ 100 KB                                                                                                                                                                                                                                                                                                                                                                               | `npm run perf:bundle`, `npx @lhci/cli autorun`                                                                                                                                                                                                                                                                                                                                                 |

CI runs all of these on every PR, in two jobs, against a Postgres 16 service container seeded with `prisma/seed.ts`.

## 14. Monitoring and observability

- **Real-user Web Vitals:** `@vercel/speed-insights` renders only when `VERCEL=1` (LCP, INP, CLS, TTFB per route, p75).
- **Logs:** `lib/logger.ts` writes one JSON object per line in production (`level`, `event`, `time` and fields; errors serialized with stack). Event names are stable (`post.created`, `rate_limited`, `ai.request_failed`, `api.posts.create_failed`, `request.unhandled_error`), so they can be used in log-drain queries.
- **Server errors:** `instrumentation.ts › onRequestError` logs the digest, path, route type and render source for every uncaught error. The `digest` matches the one shown in error boundaries. To adopt Sentry later, replace that function's body with `Sentry.captureRequestError`.
- **Uptime (to configure):** monitor `GET /robots.txt` (cheap, static) and `GET /feed.xml` (exercises the data cache) every minute from two regions, and alert on two consecutive failures.
- **Suggested alerts:** p75 LCP > 2.5 s for 3 days; 5xx rate > 1 % over 5 min; a burst of `ai.request_failed` or `rate_limited`; Neon connection errors.

## 15. Roadmap

| Priority | Item                                                                                                                           | Why                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| P0       | Set `ADMIN_USER_IDS` and replace the Gemini key (Google rejects the current one)                                               | Go-live blockers (see the deployment checklist)                                                                                |
| P0       | Run `npx prisma db push` against Neon for `Phone.kind` (ADR-021, §7)                                                           | Every phone and laptop query filters on `kind`; a build or server on Neon fails until the column exists                        |
| P1       | Adopt `prisma migrate` (baseline steps in §7)                                                                                  | Reviewed, repeatable schema changes                                                                                            |
| P1       | Upstash Ratelimit when running more than one instance                                                                          | ADR-007 limitation                                                                                                             |
| P1       | Draft preview via Draft Mode instead of `localStorage`                                                                         | Shareable previews, server-rendered                                                                                            |
| P1       | Serve card images same-origin (a Vercel rewrite to the Cloudinary cloud, locked to your cloud name and `f_auto` raster output) | Listing-page LCP is 1.95–2.06 s; it saves the extra TLS connection to `res.cloudinary.com`                                     |
| P1       | Self-host an Archivo subset limited to the weights and widths in use (wght 400–800, wdth 72–100, Latin)                        | The 89 KB font costs about 0.3 s of mobile LCP (ADR-011)                                                                       |
| P1       | Pages with prices load Archivo's latin-ext file (84 KB) for the ₹ sign alone                                                   | 174 KB of fonts on `/`, `/phones` and phone pages: Lighthouse CI's 100 KB font assertion fails on `/`                          |
| P1       | Email notification for new contact messages                                                                                    | Messages are only visible at `/messages` (ADR-012)                                                                             |
| P1       | Notify editors of new reader reviews (email, or a count in the admin)                                                          | Reviews wait unseen at `/dashboard/reviews` (ADR-020)                                                                          |
| P1       | Amazon Product Advertising API price sync for Amazon store links (price history, `priceValidUntil` in the offers)              | Amazon links show no price until prices come from its API; it would also give "lowest in 30 days" and fill "prices checked on" |
| P1       | Apply the ADR-015 keyed Fragment to the admin shell (`admin-layout-client.tsx`) and test it with Clerk test keys               | Same `<main>{children}</main>` hydration race; not testable here without Clerk                                                 |
| P2       | Keep the public stylesheet under 100 KB uncompressed, or accept a second CSS request                                           | Next splits CSS above that size, and the second file cost 0.3 s of FCP (91.5 KB today)                                         |
| P2       | After the next Next/React upgrade, remove the ADR-015 Fragment and repeat the random-delay check                               | Drop the workaround once React rewinds hydration on replay                                                                     |
| P2       | Hash-based CSP once supported for static output                                                                                | Drop `'unsafe-inline'` (ADR-006)                                                                                               |
| P2       | Name the phone in each share card's alt text (`generateImageMetadata`)                                                         | The alt is the same for every phone today                                                                                      |
| P2       | Fold `PhoneForm` and `LaptopForm` into one `DeviceForm` shell, and the two form models' list bookkeeping into a shared helper  | Duplicated by choice in ADR-021 because the admin has no browser coverage (Clerk); refactor once Clerk test keys exist in CI   |
| P2       | A laptop scene for the 3D turntable (lid open, hinge angle), reusing `PhoneViewer`'s stage states and lazy loading             | Laptops show the drawn profile instead (ADR-021)                                                                               |
| P2       | Verify "Fill with AI" against a working Gemini key with a few real laptop spec sheets                                          | Only the answer reading is unit-tested; the live extraction could not run here (the key is rejected)                           |
| P2       | Cap the output tokens of Fill with AI, once a working key can test it                                                          | Bounds the cost of each AI fill; a wrong cap could cut off the JSON                                                            |
| P2       | Move `/search` to Postgres full-text (`tsvector` + GIN index)                                                                  | `ILIKE` is fine for tens of posts, not for thousands                                                                           |
| P2       | Image alt text field in the editor                                                                                             | Body images currently rely on author-entered alt                                                                               |
| P3       | Restyle dashboard, settings and tag table to the new admin components                                                          | Consistency                                                                                                                    |
