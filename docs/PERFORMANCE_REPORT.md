# Performance report

> cms-ai 0.1.0 (original) → 0.2.0 (`perf/production-hardening`) · measured 2026-12-10
> Raw data: [`docs/performance/baseline/`](performance/baseline) and [`docs/performance/after/`](performance/after). Phone pages measured 2026-12-11, laptop pages 2026-12-12.

## Laptop pages (2026-12-12, latest)

Lighthouse 13 mobile (simulated 4G, 4× CPU slowdown), median of 3 runs, local production build (`next start` on the `.next-design` output) and the seeded local database (ADR-021).

| Page                                   | Perf | A11y | SEO | BP  | FCP    | LCP    | TBT   | CLS   | JS     | Font   |
| -------------------------------------- | ---- | ---- | --- | --- | ------ | ------ | ----- | ----- | ------ | ------ |
| `/laptops`                             | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 12 ms | 0.001 | 131 KB | 174 KB |
| `/laptops/asus-zenbook-14-oled-ux3405` | 100  | 100  | 100 | 100 | 1.09 s | 1.09 s | 31 ms | 0.002 | 139 KB | 174 KB |
| `/laptops/apple-macbook-air-13-m3`     | 100  | 100  | 100 | 100 | 1.09 s | 1.09 s | 31 ms | 0.002 | 139 KB | 174 KB |

- **JavaScript (gzip):** a laptop page's first load is 116.5 KB in the build's route table (budget 150; the phone page is 124.1 KB because of the 3D viewer's controls, which laptops do not have yet). The listing routes are 110 KB, the same as the phone listings. Motion code still loads only on the reader's first scroll, pointer or key event (ADR-018).
- **CSS:** the public stylesheet grew from 91.5 KB to 93.6 KB (93,591 B) for the whole laptop feature, under the 100 KB (102,400 B) single-file limit, because the laptop components reuse the phone components' class vocabulary (ADR-021). Every laptop page loads one stylesheet (checked by the e2e suite).
- **Fonts:** as for phone pages, the ₹ sign pulls in Archivo's latin-ext file, so the font total is 174 KB (see the phone section above).
- **HTML:** the drawn laptop is one SVG with a single path for the keyboard, so a listing of twelve cards adds about 2 KB per card before compression.

## Phone pages (2026-12-11)

Lighthouse 13 mobile (simulated 4G, 4× CPU slowdown), median of 5 runs, local production build (`next start`) and the seeded local database.

| Page                               | Perf | A11y | SEO | BP  | FCP    | LCP    | TBT   | CLS   | JS     | Font   |
| ---------------------------------- | ---- | ---- | --- | --- | ------ | ------ | ----- | ----- | ------ | ------ |
| `/phones/samsung-galaxy-s23-ultra` | 100  | 100  | 100 | 100 | 1.09 s | 1.09 s | 29 ms | 0.002 | 145 KB | 174 KB |
| `/phones`                          | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 11 ms | 0     | 131 KB | 174 KB |

- **JavaScript (gzip):** a phone page's first load is 123 KB in the build's route table, the most of any public route (budget 150). Motion code loads on the reader's first scroll, pointer or key event: GSAP with its CSS plugin 28.2 KB, ScrollTrigger 17.5 KB and the motion runtime 3.6 KB. three.js (145.3 KB) and the 3D scene (5.8 KB) load only after an interaction, once the viewer comes near, so Lighthouse never loads them (ADR-018).
- **CSS:** every public page loads one stylesheet, 91.5 KB (17.1 KB gzip), under the 100 KB (102,400 B) limit for a single file. Admin pages add the 106.5 KB admin sheet (ADR-017).
- **Count-ups:** on desktop and Pixel 7, every count-up is already counting 0.15 s after it is fully in view, and none shows 0 while visible.
- **Fonts: over budget.** The ₹ sign (U+20B9) is outside Archivo's Latin subset, so any page that shows a price also downloads Archivo's latin-ext file (84 KB) for that one glyph. That makes 174 KB of fonts on `/` (its phone strip), `/phones`, brand hubs and phone pages; articles and tag pages still load only the Latin file (88 KB). The scores above are unaffected (`font-display: swap`), but Lighthouse CI's 100 KB font assertion fails on `/`. `lighthouserc.json` does not list a phone page yet, for the same reason.

## After the theme toggle and teardown (same day)

Same method: Lighthouse 13 mobile, median of 3 runs, local production build and database. This machine's system theme is dark, so these runs render the dark theme. A separate accessibility pass with Chrome forced to light and to dark (`--blink-settings=preferredColorScheme=1|0`) scored 100 in both on `/`, the article and `/contact`.

| Page                                      | Perf | A11y | SEO | BP  | FCP    | LCP    | TBT   | CLS   | JS     | Font  |
| ----------------------------------------- | ---- | ---- | --- | --- | ------ | ------ | ----- | ----- | ------ | ----- |
| `/`                                       | 98   | 100  | 100 | 100 | 0.91 s | 2.34 s | 11 ms | 0     | 134 KB | 89 KB |
| `/blog/what-actually-moves-lcp-on-mobile` | 97   | 100  | 100 | 100 | 0.91 s | 2.51 s | 16 ms | 0.008 | 131 KB | 89 KB |
| `/contact`                                | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 8 ms  | 0     | 142 KB | 89 KB |
| `/terms`                                  | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 10 ms | 0.001 | 130 KB | 89 KB |
| `/about`                                  | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 8 ms  | 0     | 130 KB | 89 KB |

- **Cost of the two features:** homepage JS 126 → 134 KB transferred, of which 4.4 KB is the teardown's own chunk. Other pages gained 2–3 KB, mostly the theme toggle. Homepage first-load JS in the build's route table is 115 KB (budget 150).
- **LCP:** homepage runs ranged 1.87–2.35 s, within the redesign's spread. On the article the LCP element is the hero image in every run, but individual runs fall into two clusters, about 2.2–2.5 s and about 3.0 s. The pre-theme redesign set showed the same split (2.43, 2.18 and 2.94 s). Since this change, 6 of 11 article runs landed in the slower cluster, so the median moves between sets (this set 2.51 s, a 5-run set 3.01 s). That sample is too small to tell a real shift from noise, and the cause of the slower cluster is not pinned down. The article's JS grew only by the toggle, and its CSS is still one file.
- **Three regressions found and fixed while measuring:**
  1. _A second stylesheet pushed FCP from 0.91 to 1.21 s._ Next merges CSS into one file only up to 100 KB uncompressed. The dark tokens and teardown styles crossed that, and the font's `@font-face` rules moved into a separate render-blocking file. Removing the unused `lg:prose-xl` variant from the draft preview (about 6 KB; the preview now matches articles) brought it back to one 98.5 KB file. An e2e test now fails if a public page links more than one stylesheet. About 1.5 KB of headroom is left.
  2. _Accessibility dropped to 96–97._ The `.prose-blog` rules sat inside `@layer components`, but the typography plugin's `.prose` rules live in the utilities layer, which wins every conflict. Article text therefore kept the plugin's grey in both themes, which is 1.9:1 on the dark background. The rules are now unlayered. The selected teardown part's red number (3.7:1 in light mode, 2.7:1 in dark) became `text-paper/70` (9.2:1 and 6.9:1).
  3. _Every public page downloaded the teardown._ Next maps client modules that all public pages use (`HoverPrefetchLink`, `next/form`) to the homepage's chunk, so whatever the homepage imports statically, every page loads. The teardown now loads through `next/dynamic` from a client wrapper into its own chunk, and it is still server-rendered. The shared chunk went from 6.4 to 3.1 KB gzip.
- **Hydration race (ADR-015):** Playwright delayed the page's JS chunks at random (30–430 ms each) with `page.route` on the Pixel 7 profile, and the run counted `pageerror` events containing React error #418. Before the fix, 9 of 240 loads of `/about` hit it, and each one re-rendered the whole page on the client. After the keyed-Fragment fix, 0 of 720 did (240 on `/about`, 480 on `/`). Under normal load the rate was about 1 in 100. To repeat the check, delay every chunk except the React DOM, Next runtime and webpack chunks; the latest run used `/_next/static/chunks/(?!webpack|main-app|4bd1b696|1255)` (the last two are this build's React DOM and Next runtime chunk ids).

## After the redesign (same day, later)

The public redesign (ADR-011) was measured with the same method: Lighthouse 13 mobile, median of 3 runs, local production build and database.

| Page                                      | Perf | A11y | SEO | BP  | FCP    | LCP    | TBT   | CLS   | JS     | Font  |
| ----------------------------------------- | ---- | ---- | --- | --- | ------ | ------ | ----- | ----- | ------ | ----- |
| `/`                                       | 99   | 100  | 100 | 100 | 0.91 s | 2.21 s | 13 ms | 0     | 126 KB | 89 KB |
| `/blog/what-actually-moves-lcp-on-mobile` | 98   | 100  | 100 | 100 | 0.91 s | 2.43 s | 15 ms | 0.008 | 128 KB | 89 KB |
| `/contact` (new)                          | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 11 ms | 0     | 139 KB | 89 KB |
| `/terms` (new)                            | 100  | 100  | 100 | 100 | 0.91 s | 0.91 s | 32 ms | 0.001 | 127 KB | 89 KB |

**The LCP < 2.0 s target below is no longer met** on listing and article pages, although both stay under the 2.5 s "good" threshold. The cause is the 89 KB Archivo font, which competes with the LCP image: with the font blocked, home LCP is 1.89–1.93 s. On articles the larger hero image is now the LCP element. The planned fix is a self-hosted Archivo subset (roadmap, `PROJECT_DOCUMENTATION.md` §15).

## Summary against the targets

All numbers are Lighthouse 13 mobile (simulated slow 4G, 4× CPU slowdown). Original: median of 3 runs. Optimized: median of 5. The worst of the three measured pages is shown.

| Metric                                       | Target   | Original                              | Optimized                               | Status                          |
| -------------------------------------------- | -------- | ------------------------------------- | --------------------------------------- | ------------------------------- |
| Lighthouse Performance                       | ≥ 95     | 90                                    | **99**                                  | ✅                              |
| Accessibility / SEO / Best Practices         | —        | 96 / 82 / 77                          | **100 / 100 / 100**                     | ✅                              |
| LCP (mobile)                                 | < 2.0 s  | 3.46 s                                | **1.99 s**                              | ✅ (thin margin, see below)     |
| TBT (lab proxy for INP)                      | < 200 ms | 66 ms                                 | **14 ms**                               | ✅                              |
| INP                                          | < 200 ms | not measurable in lab                 | not measurable in lab                   | ⏳ field data after deploy      |
| CLS                                          | < 0.1    | 0                                     | **0**                                   | ✅                              |
| TTFB                                         | < 500 ms | uncached render per view (home, tags) | static, CDN-cacheable HTML              | ✅ by design; verify on the CDN |
| First-load JS (gzip, own bundles)            | ≤ 150 KB | 157 KB home, 156 KB tags              | **110 KB** (all public routes ≤ 117 KB) | ✅                              |
| JS actually downloaded (incl. third parties) | —        | 530 KB                                | **124 KB**                              | −77 %                           |
| Image payload per page                       | ≤ 500 KB | **3 142 KB** (article)                | **162 KB** (worst page)                 | ✅                              |
| Font payload                                 | ≤ 100 KB | 47 KB                                 | 48 KB                                   | ✅ (unchanged)                  |

## Lighthouse, page by page

| Page                                      | Build     | Perf    | A11y    | SEO     | BP      | FCP        | LCP        | TBT       | CLS | JS         | Images     | Total      | Requests |
| ----------------------------------------- | --------- | ------- | ------- | ------- | ------- | ---------- | ---------- | --------- | --- | ---------- | ---------- | ---------- | -------- |
| `/`                                       | original  | 90      | 96      | 82      | 77      | 1.95 s     | 3.46 s     | 66 ms     | 0   | 530 KB     | 260 KB     | 895 KB     | 38       |
|                                           | optimized | **99**  | **100** | **100** | **100** | **0.91 s** | **1.95 s** | **14 ms** | 0   | **121 KB** | **162 KB** | **357 KB** | **18**   |
| `/blog/what-actually-moves-lcp-on-mobile` | original  | 91      | 100     | 100     | 77      | 2.02 s     | 3.22 s     | 35 ms     | 0   | 487 KB     | 3 142 KB   | 3 711 KB   | 32       |
|                                           | optimized | **100** | 100     | 100     | **100** | **0.91 s** | **0.91 s** | **14 ms** | 0   | **123 KB** | **121 KB** | **326 KB** | **17**   |
| `/tags/react`                             | original  | 91      | 96      | 82      | 77      | 1.92 s     | 3.24 s     | 65 ms     | 0   | 529 KB     | 175 KB     | 808 KB     | 38       |
|                                           | optimized | **99**  | **100** | **100** | **100** | **0.91 s** | **1.99 s** | **14 ms** | 0   | **124 KB** | **118 KB** | **318 KB** | **20**   |

Changes:

- **LCP:** −1.51 s (−44 %) on home, −2.31 s (−72 %) on the article, −1.25 s (−39 %) on the tag page.
- **Bytes per page:** −60 % to −91 %.
- **Requests:** roughly halved.

**LCP margin.** On listing pages the LCP element is the first post card's image, fetched from Cloudinary. Over the last three measurement rounds (the final code and two near-final versions), listing-page LCP medians ranged from 1.95 to 2.06 s. The target is met, but with little headroom. The next two levers are in `PROJECT_DOCUMENTATION.md` §15: same-origin delivery for card images and a smaller font.

## Where the wins came from

Each fix below is tied to the evidence that motivated it and to the measured change. Fixes were measured together, not one by one, except where a row says otherwise.

| #   | Fix                                                                            | Evidence before                                                                                                                                | Measured after                                                                               |
| --- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1   | Clerk only on admin routes (ADR-002)                                           | 10 Clerk requests and 310 KB of JS on the home page; 4 handshake redirects (Lighthouse "redirects": 1.75 s potential saving); bf-cache blocked | 0 Clerk requests on public pages; no redirects; JS 530 → 121 KB                              |
| 2   | Static generation + ISR + tag purges (ADR-003)                                 | Home and tags sent `private, no-store` and rendered against the database on every view                                                         | All public pages `s-maxage=3600, stale-while-revalidate=86400`; home HTML 10.6 → 8.7 KB gzip |
| 3   | Cloudinary loader, `sizes`, srcset, lazy body images (ADR-004)                 | One 3.1 MB in-article image; card images without `sizes`                                                                                       | Article images 3 142 → 121 KB (−96 %)                                                        |
| 4   | Server components, CSS motion (ADR-010)                                        | 188 KiB unused JS; framer-motion and client cards                                                                                              | Own first-load JS 157 → 110 KB gzip                                                          |
| 5   | Metadata, canonical, JSON-LD                                                   | No `<title>`, no meta description (SEO 82)                                                                                                     | SEO 100 on every page                                                                        |
| 6   | `fetchPriority="high"` on the LCP preload + `q_auto:eco` thumbnails            | Run 1 of the new build: LCP 2.08 s; card images 229 KB                                                                                         | Images 229 → 162 KB; LCP 2.08 → 1.95 s (isolated A/B, 3 runs each)                           |
| 7   | 26 KB default favicon → 0.6 KB generated icon; header links prefetch on intent | Both requested at load, competing with the LCP image                                                                                           | −2 RSC prefetches, −25 KB at High priority; requests 20 → 18                                 |
| 8   | `pre > code` contrast fix                                                      | Article A11y 96 (contrast 1.11:1)                                                                                                              | A11y 100                                                                                     |

## Bundle sizes (first-load JS, gzip, from the build manifests)

| Route                      | Original | Optimized               |
| -------------------------- | -------- | ----------------------- |
| `/` (and `/page/N`)        | 157.1 KB | 109.7 KB                |
| `/tags/[tagName]`          | 155.6 KB | 109.7 KB                |
| `/blog/[slug]`             | 103.7 KB | 109.7 KB                |
| `/topic`                   | 102.0 KB | 104.0 KB                |
| `/about`                   | 103.7 KB | 100.7 KB                |
| `/preview`                 | 114.3 KB | 116.8 KB                |
| `/posts/new` (admin)       | 173.3 KB | 129.9 KB                |
| `/posts/edit/[id]` (admin) | 139.2 KB | 142.2 KB                |
| `/test/gemini`             | 142.9 KB | removed (it was public) |

- These figures count only the app's own bundles. They exclude the 310 KB the original public pages also loaded from Clerk's CDN; the "JS actually downloaded" row in the summary includes it.
- The article route grows by 6 KB because it now ships `next/image` and the hover-prefetch link for the "Keep reading" cards. Its real download is still −75 %, because Clerk is gone.
- The original build also shipped the Gemini API key in 2 static chunks. The optimized build has none (`grep -rE 'AIza[0-9A-Za-z_-]{35}' .next/static`).

## HTML and caching

| Page          | Original HTML (gzip) | Cache-Control                              | Optimized HTML (gzip) | Cache-Control                                 |
| ------------- | -------------------- | ------------------------------------------ | --------------------- | --------------------------------------------- |
| `/`           | 88.4 KB (10.6 KB)    | `private, no-cache, no-store`              | 65.2 KB (8.7 KB)      | `s-maxage=3600, stale-while-revalidate=86400` |
| `/blog/…`     | 34.3 KB (6.2 KB)     | `s-maxage=31536000` (stale until redeploy) | 63.3 KB (10.8 KB)     | same as above, purged on publish              |
| `/tags/react` | 82.2 KB (8.8 KB)     | `private, no-cache, no-store`              | 52.2 KB (6.3 KB)      | same as above                                 |
| `/topic`      | 23.3 KB (4.1 KB)     | `s-maxage=31536000`                        | 22.5 KB (3.8 KB)      | same as above                                 |

The article HTML grew by 4.6 KB gzip. That growth is responsive `srcset` markup, a blurred placeholder and three related-post cards, and it cuts image transfer by about 3 MB.

## Reproducing these numbers

Both builds were measured on the same machine against the same database and seed, one after the other:

```bash
# 1. Throwaway Postgres + deterministic content
createdb cms_ai_bench
export DATABASE_URL=postgresql://postgres@localhost:5432/cms_ai_bench
npx prisma db push && npm run db:seed

# 2. Production build + server (never measure `next dev`)
NEXT_PUBLIC_SITE_URL=http://localhost:3200 npm run build
npx next start -p 3200 &

# 3. Lighthouse 13, mobile preset (simulated slow 4G, 4× CPU), median of 5 runs
npm run perf:lighthouse -- --base http://localhost:3200 \
  --paths "/,/blog/what-actually-moves-lcp-on-mobile,/tags/react" --runs 5 --out perf-results/after

# 4. First-load JS per route (gzip) and the 150 KB budget gate
npm run perf:bundle

# 5. Everything CI asserts (headers, 404s, JSON-LD, lazy images, no secrets in HTML)
npm run test:e2e
```

To measure the original code, check out the commit before this branch and use the same steps. It needs `typescript.ignoreBuildErrors` because the original does not pass `next build`: its `params` types are not Promises. The seed must run from this branch, since the original `seed.js` was replaced.

**Environment:** Windows 11, Node 24, Next.js `next start` (gzip on), Postgres 16 on localhost, images from Cloudinary's public `demo` cloud, Lighthouse 13 via `npx`, Chrome stable.

**Caveats, read before quoting these numbers:**

- **TTFB here is localhost (2–9 ms)** and says nothing about production. In production, public pages are CDN hits: expect 30–100 ms at the edge versus the original's uncached render, which had to reach Neon in us-west-2 on every view.
- Lighthouse simulates the network ("lantern"), so third-party latency (Cloudinary) and run-to-run noise still move LCP by about ±100 ms. That is why medians of 5 are reported.
- **INP cannot be measured in a lab navigation.** TBT is the lab proxy. Real INP comes from Speed Insights after deploy. Public pages now run almost no client JS (≈15 ms TBT), so INP should be well under 200 ms.

## Deployment checklist

Work through this top to bottom for the first production deploy. Items marked ❗ are blockers.

### Secrets and environment

- [ ] ❗ **Rotate the Google Gemini API key.** The original build shipped it in two public JavaScript chunks (`NEXT_PUBLIC_GEMINI_API_KEY`), so treat it as leaked.
- [ ] ❗ Rename env vars on the host: `NEXT_PUBLIC_GEMINI_API_KEY` → `GEMINI_API_KEY`, `NEXT_PUBLIC_GEMINI_MODEL` → `GEMINI_MODEL`, `NEXT_PUBLIC_CLOUDINARY_API_KEY` → `CLOUDINARY_API_KEY`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` → `CLOUDINARY_CLOUD_NAME`. The app still reads the old names but logs a deprecation warning at boot.
- [ ] ❗ Set `ADMIN_USER_IDS` to your Clerk user ID (Clerk dashboard → Users). With it empty, production refuses every admin login.
- [ ] ❗ Set `NEXT_PUBLIC_SITE_URL` to the canonical `https://` origin. Canonical URLs, sitemap, RSS and OG tags are built from it.
- [ ] Use Clerk **production** keys (`pk_live_`/`sk_live_`) and add the production domain in Clerk. The admin CSP derives the Clerk host from the publishable key automatically.
- [ ] Remove `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` / `_AFTER_SIGN_UP_URL`; redirects are now set in code (`/dashboard`).
- [ ] Confirm the boot log prints no `[env]` warnings.

### Database

- [x] `npx prisma db push` against Neon to add the `(published, createdAt DESC)` index. Done: on 2026-12-11 the Neon schema matched `prisma/schema.prisma`, this index included.
- [ ] Use Neon's pooled connection string (`-pooler` host) for `DATABASE_URL`.
- [ ] Optional: baseline `prisma migrate` (steps in PROJECT_DOCUMENTATION.md §7) before the next schema change.

### Build and hosting

- [ ] `vercel.json` pins functions to `pdx1`, next to Neon us-west-2. Keep the database and functions in the same region.
- [ ] The build needs `DATABASE_URL` (public pages pre-render). If the build machine cannot reach the DB, the build fails loudly rather than shipping empty pages.
- [ ] CI is green (format, lint, typecheck, unit, build, 150 KB budget, e2e, Lighthouse CI).

### CDN and caching

- [ ] Verify the HTML cache header on a public page: `curl -sI https://<domain>/ | grep -i cache-control` → `s-maxage=3600, stale-while-revalidate=86400`. On Vercel, the edge also reports `x-vercel-cache: HIT` on the second request.
- [ ] Self-hosted: put a CDN in front that honours `s-maxage` and `stale-while-revalidate`, and do not cache responses for `/dashboard`, `/posts`, `/tags`, `/settings`, `/sign-in` or `/api` (they send `private, no-store`).
- [ ] Publish a test post and confirm it appears on `/`, its tag page, `/feed.xml` and `/sitemap.xml` immediately. This exercises the on-demand `revalidateTag` path.

### Security headers

- [ ] `curl -sI https://<domain>/` shows `content-security-policy`, `strict-transport-security`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy` and `permissions-policy`, and no `x-powered-by`.
- [ ] Sign in to `/dashboard` with the browser console open: there must be no CSP violations (Clerk, Turnstile and Cloudinary uploads work).
- [ ] Before submitting the domain to the HSTS preload list, make sure every subdomain serves HTTPS (the header includes `includeSubDomains; preload`).
- [ ] A Clerk account that is **not** in `ADMIN_USER_IDS` sees the 403 screen and cannot call actions or `/api/posts`.

### SEO

- [ ] `https://<domain>/robots.txt` lists the sitemap; `https://<domain>/sitemap.xml` contains posts, tags and `/topic`, and no drafts or admin URLs.
- [ ] Submit the sitemap in Google Search Console and Bing Webmaster Tools.
- [ ] Validate one article with Google's Rich Results Test (BlogPosting and BreadcrumbList).
- [ ] Old `/?page=N` links return 308 to `/page/N`.

### Monitoring and backups

- [ ] Enable Vercel Speed Insights (the component is already in the root layout and renders only on Vercel). Watch p75 LCP, INP and CLS per route.
- [ ] Uptime monitor (Better Stack, UptimeRobot or Checkly) on `GET /robots.txt` and `GET /feed.xml` every minute from two regions; alert on two consecutive failures.
- [ ] Log drain or Vercel log search saved for `level:error` and the `request.unhandled_error`, `ai.request_failed` and `rate_limited` events.
- [ ] Neon: confirm point-in-time restore is enabled (retention ≥ 7 days on paid plans) and do one test restore into a branch.
- [ ] Cloudinary: uploaded media is not in the database. Enable Cloudinary backup, or export the `cms-ai-project` folder periodically.
