# Design system: public site

The reader-facing pages (`src/app/(public)`) share one small visual system, built for a smartphone-review publication. The admin area keeps its own retro styling and is not covered here.

**Direction: "the handset".** The site borrows the look of a phone rather than a newspaper. It uses one condensed grotesque, a white "screen" surface, glass-grey panels with large device-like corners, and a single red notification badge as the brand mark. Colour is spent almost entirely on that badge. Everything else is graphite on white. Phone pages (`/phones/…`) add one more layer on top: a coloured "poster" for each phone, described under [Phone pages](#phone-pages); laptop pages (`/laptops/…`) reuse it with a drawn laptop, described under [Laptop pages](#laptop-pages).

## Tokens (`src/app/tokens.css`, `@theme`)

| Token                   | Value           | Use                                                                    | Contrast                         |
| ----------------------- | --------------- | ---------------------------------------------------------------------- | -------------------------------- |
| `paper`                 | `#ffffff`       | Page background, text on graphite                                      | —                                |
| `glass`                 | `#eef1f4`       | Panels: footer, contact form, mobile contents, link tiles              | —                                |
| `graphite`              | `#16181b`       | Text, primary buttons, focus outlines                                  | 17.8:1 on paper, 15.7:1 on glass |
| `steel`                 | `#59616b`       | Secondary text: meta, descriptions, hints                              | 6.3:1 on paper, 5.5:1 on glass   |
| `badge`                 | `#d92d20`       | Brand dot, active-nav bar, link underlines, hover fills, error accents | 4.8:1 on paper (non-text use)    |
| `control`               | `#7a838e`       | Form-field borders (WCAG 1.4.11 needs 3:1)                             | 3.8:1 on paper, 3.4:1 on glass   |
| `hairline`              | `#d5dae0`       | Dividers only, never a control's only boundary                         | decorative                       |
| `radius-screen` / `-sm` | 1.75 / 1.25 rem | Lead and hero images, panels / cards and thumbnails                    | —                                |

Use the red only as a dot, a 2–3 px line or a hover fill. Never set body-size text in it.

## Dark theme

The head script (ADR-013) sets `html[data-theme]` before first paint, from the reader's stored choice or their system setting. In dark mode the same tokens take new values, on the public site only (`[data-site='public']`); the admin stays light.

| Token      | Dark value | Contrast                                       |
| ---------- | ---------- | ---------------------------------------------- |
| `paper`    | `#0c0d10`  | —                                              |
| `glass`    | `#1a1d22`  | —                                              |
| `graphite` | `#eceef1`  | 16.7:1 on paper, 14.5:1 on glass               |
| `steel`    | `#a3abb5`  | 8.4:1 on paper, 7.3:1 on glass                 |
| `badge`    | `#ff5a47`  | 6.3:1 on paper; paper text on badge also 6.3:1 |
| `control`  | `#737c89`  | 4.6:1 on paper, 4.0:1 on glass                 |
| `hairline` | `#2c3038`  | decorative (1.5:1)                             |

- Build with token classes (`bg-paper`, `text-graphite`) and components switch themes with no extra work. For anything a token cannot express, such as an icon swap, use the `theme-dark:` variant (`theme-dark:hidden`).
- Never put `badge` text on `graphite`: that is 3.7:1 in light and 2.7:1 in dark. The selected teardown part shows its number in `text-paper/70` instead (9.2:1 light, 6.9:1 dark).
- Focus outlines use `--focus-ring`, which follows `graphite`.
- In dark mode, article code blocks sit on `glass`, and `mark` is an inverted graphite highlight in both themes.

## Type

- **Archivo**, variable, with weight (100–900) and width (62–125) axes, loaded by `next/font` in `src/app/layout.tsx` (one 89 KB Latin file, preloaded, `display: swap`).
- **Headlines:** the `font-condensed` utility (`font-stretch: 72%`), `font-extrabold`, `tracking-tight`, leading about 0.98, `text-balance`.
- **Body:** normal width, 400. Labels use 600.
- Numbers in meta, counts and tables use `tabular-nums`.
- In `cn()` calls, put the font-size class **before** any `leading-*` class. `tailwind-merge` drops a line-height that comes before a size.
- In client components, build class strings with template literals, not `cn()`. `tailwind-merge` adds about 8 KB to the page's JavaScript.

Article bodies use `@tailwindcss/typography` (`prose prose-lg prose-blog`). `.prose-blog` maps the `--tw-prose-*` variables to the tokens. It sets condensed h2–h4, red 2 px link underlines, rounded images, tabular tables and inline code on glass. Keep these rules **outside any `@layer`**. The plugin's `.prose` rules live in the utilities layer, which wins every conflict with the components layer whatever the specificity. Inside a layer, the plugin's own greys applied in both themes (1.9:1 in dark mode).

## Layout

- `page-container` utility: max width 76 rem, 1 rem side padding (1.5 rem from 640 px).
- Header 4 rem, sticky. `scroll-padding-top: 5rem` keeps anchor targets (contents links) clear of it.
- Reading measure: 68ch for article and legal text.
- `blueprint` utility: a 22 px dot grid in `control`, used behind the teardown and on the 404 page.
- The archive grid (`PostIndex`) is ruled: cards sit in cells drawn with hairline borders, in 1, 2 or 3 columns.
- Articles show a 2 px red reading-progress bar under the header. It is a CSS scroll-driven animation (`animation-timeline: scroll()`) with no JavaScript, and it is hidden under reduced motion and in browsers without support.

## Phone pages

Each phone page opens with a **poster**: a coloured panel with the phone's name in giant condensed type, a tilted band carrying one headline feature, the drawn or photographed phone, and round camera "bubbles". Below the poster the page returns to the normal tokens, so the data sections stay calm and easy to scan.

### Poster palettes (`src/lib/phones/palettes.ts`)

The editor picks one of five palettes per phone: Graphite, Navy and sand, Lilac and gold, Forest, and Ember. A palette has eight colours, in a light and a dark version. `paletteStyle(key)` writes them to an element as `--pl-*` (light) and `--pd-*` (dark) custom properties. The `.poster` class in `globals.css` maps the right set to `--poster-*` for the current theme. Use them as `bg-poster-paper`, `text-poster-ink` and so on, only inside an element with the `poster` class and that inline style.

| Token                           | Use                                     | Lowest contrast across palettes, light / dark |
| ------------------------------- | --------------------------------------- | --------------------------------------------- |
| `poster-paper`                  | Poster background                       | —                                             |
| `poster-ink`                    | Name, headings, body text on the poster | 11.0:1 / 14.1:1 on paper                      |
| `poster-muted`                  | Secondary text on the poster            | 6.4:1 / 7.7:1 on paper                        |
| `poster-band` / `-band-ink`     | The tilted headline band and its text   | 6.4:1 / 9.7:1                                 |
| `poster-bubble` / `-bubble-ink` | Camera bubbles and their text           | 5.7:1 / 8.4:1                                 |
| `poster-accent`                 | Small rules and dots only, never text   | 3.2:1 / 5.8:1 on paper (non-text use)         |

`tests/unit/phones-palettes.test.ts` fails (and so does CI) if any palette drops below these targets: 7:1 for ink, 4.5:1 for other text and 3:1 for the accent. `readableOn(hex)` picks black or white for text on a colour swatch.

### Stylesheets (ADR-017)

- `src/app/tokens.css` holds the tokens, the `theme-dark` and `js` variants and the custom utilities. Both stylesheets use it.
- `globals.css` is the only stylesheet on public pages, phone and laptop pages included. It imports the hand-written phone partials in `src/components/phones/*/*.css` and the laptop story partial, and skips admin-only files with `@source not`. It is 93.6 KB and must stay under Next's 100 KB (102,400 B) chunk limit to ship as one file.
- Admin pages also load `src/app/(admin)/admin.css` (106.5 KB). It generates every utility used anywhere in `src/`, so it is complete wherever it is loaded.
- Never give a public route a second utilities sheet. Each sheet sorts only its own utilities, so `hidden` in a later sheet beats `md:flex` in an earlier one. React keeps a sheet loaded after a client-side navigation, so the damage follows the reader to the next page. The e2e suite checks that blog and phone pages load one stylesheet, and that the header still works after leaving a phone page.
- Every class used in a public file adds to every public page's sheet. Keep admin-only markup in the admin folders.
- tw-animate-css loads only in the admin sheet, so public pages can't use `animate-in` classes.

### Motion (ADR-018)

- The server renders every section in its final state. Motion is an enhancement that starts only after the reader's first scroll, tap or key press, and never touches the H1, the hero image or anything visible at load.
- Sections opt in with data attributes (`src/components/phones/motion/contract.ts`):

  | Attribute             | Effect                                  | Markup needed                                                                         |
  | --------------------- | --------------------------------------- | ------------------------------------------------------------------------------------- |
  | `data-reveal`         | Fades in with a 12 px rise              | —                                                                                     |
  | `data-reveal-stagger` | Its children reveal one after another   | —                                                                                     |
  | `data-countup`        | Counts up to its value                  | Render `<Countup value={…} />`, which prints the final value and a screen-reader copy |
  | `data-draw`           | An SVG stroke draws to its final length | `pathLength="1"`, `stroke-dasharray="1"`, the final `stroke-dashoffset`               |
  | `data-grow`           | A bar grows from the left to its value  | Inline `transform: scaleX(v)` and a left transform origin                             |

- Only opacity and transform are animated, 400–600 ms, with an ease-out curve. Reveals happen once. Scroll-linked motion follows the scrollbar directly (scrub), with no smoothing and no scroll hijacking.
- `prefers-reduced-motion: reduce` builds no animation at all.
- The theme script also sets `html[data-js]`. Use the `js:` variant for layout that only makes sense with scripts running, so readers without JavaScript get a complete static layout.

### Phone page parts (`src/components/phones`)

Top to bottom, as `src/app/(public)/phones/[slug]/page.tsx` renders them. Only the parts marked (client) ship JavaScript.

| Part                                         | Notes                                                                                                                                                                                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PhoneHero`                                  | The poster: maker, the model as the h1, tagline, launch price and month, a "Check price on Amazon" button when an Amazon link exists, our score, the reader rating (links to the reviews), the drawn phone with spec bubbles, and the headline band. |
| `SectionNav` (client)                        | Sticky under the header. An IntersectionObserver marks the section crossing a fixed reading line with `aria-current`; a control that keyboard focus reaches under the stuck bar is scrolled clear of it (WCAG 2.4.11).                               |
| `KeySpecs`                                   | Six cards: display, chipset, main camera, battery, memory and software. Numbers use `Countup`.                                                                                                                                                       |
| `PhoneStory`                                 | The spec story: chapters beside a sticky drawn phone (CSS sticky, no pin). It reads as plain content without motion.                                                                                                                                 |
| `DesignSection` + `PhoneViewer` (client)     | Dimensions, build and colours beside the 3D turntable. three.js loads only after an interaction and when the stage is near. Save-Data shows a "Load 3D view" button. Without WebGL the drawing stays.                                                |
| `PricesSection`                              | Launch prices per memory variant. Store links appear only for stores the admin entered; there are no invented retailer links. Amazon links show no price (Amazon's rule) and carry the Associates disclosure.                                        |
| `SpecsSection`                               | Every spec group as a table, and a "Spotted a mistake?" link to `/contact`.                                                                                                                                                                          |
| `ReviewSection`                              | Our verdict, score ring, per-area score bars, pros and cons, and the review text (`prose prose-lg max-w-none prose-blog`).                                                                                                                           |
| `ReaderReviews` + `ReviewForm` (client form) | Rating summary and latest reviews (approved only), and the review form. New reviews wait for a moderator. The form works without JavaScript.                                                                                                         |
| `QuickAnswers`                               | `<details>` questions answered from the spec sheet, the first one open. Deliberately no FAQPage markup.                                                                                                                                              |
| `RelatedPhones`                              | `PhoneCard`s for related phones.                                                                                                                                                                                                                     |
| `DraftBanner`                                | Shown only in an admin's draft preview, with a link that ends the preview.                                                                                                                                                                           |

## Laptop pages

Laptop pages (`/laptops/…`, ADR-021) are the phone pages with the device swapped. They use the same poster palettes, the same tokens, the same stylesheet and the same motion contract; only what the device is changes. Keep that rule: a laptop component should reuse a phone component's class vocabulary rather than invent a layout, so the public sheet stays under its 100 KB limit (it grew from 91.5 KB to 93.6 KB for the whole feature).

### Laptop page parts (`src/components/laptops`)

Top to bottom, as `src/app/(public)/laptops/[slug]/page.tsx` renders them. Parts not listed here are the phone components themselves (`SectionNav`, `PricesSection`, `SpecsSection`, `ReviewSection`, `ReaderReviews` and its form, `QuickAnswers`, `DraftBanner`, `PhoneMotion`), given a laptop through a prop.

| Part                         | Notes                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LaptopHero`                 | The poster, laid out exactly as `PhoneHero`: maker, model as the h1, tagline, launch price and month, the Amazon button, our score, the reader rating, the band. The stage holds the drawn laptop (lid open) and **figure bubbles** instead of camera bubbles: screen size, battery Wh, weight and the largest RAM sold, in the phone bubbles' sizes and classes.         |
| `LaptopKeySpecs`             | `KeySpecTiles` (the phone grid, now shared) with six laptop tiles: processor, graphics, display, RAM and storage, battery, weight.                                                                                                                                                                                                                                        |
| `LaptopStory`                | The spec story: display, processor, graphics, battery and design chapters beside a sticky plate. The plate shows the laptop from the front and, for the design chapter, in profile; marks are a screen diagonal, two chip outlines, a flat battery and thickness and depth lines. Same CSS and runtime as the phone story; `story.css` here only sizes the landscape box. |
| `DesignSection` (laptop)     | Build facts and colours beside the drawn profile on the phone viewer's spotlit stage, plus the ports the spec sheet lists. No 3D turntable in this pass.                                                                                                                                                                                                                  |
| `RelatedLaptops`             | `LaptopCard`s for related laptops.                                                                                                                                                                                                                                                                                                                                        |
| `LaptopListing`, `listing/*` | `/laptops`, its archive pages and brand hubs, with `BrandChips` in laptop mode, the laptop share card (the phone card's layout with a drawn laptop) and sitemap entries.                                                                                                                                                                                                  |

### Components (`src/components`)

| Component            | Notes                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LaptopCard`         | A laptop in a grid, on its poster colours: photo or drawn laptop, score badge, launch month, name, key line and from-price. One stretched link, not an `<article>`.                                                                                                                                                                                                                     |
| `LaptopIllustration` | A generic laptop drawn in SVG from one fact, the body colour: lid open from the front (screen, webcam dot, hinge, perspective deck with a one-path keyboard and a trackpad) or in profile (slim base, tilted lid, port slots). 4:3 (viewBox 400 × 300). No brand marks. Decorative unless given a `title`. The geometry lives in `src/lib/laptops/art.ts`, shared with the story marks. |

### Laptop rules

- The hero's figure bubbles use the phone bubbles' tiers (`bubbleTier`), so four figures lay out like four cameras.
- The story plate is a landscape 480 × 380 box (`src/components/laptops/story/geometry.ts`); `story-laptop` scopes the overrides, and the faces are `front` and `side`. The motion runtime shows whichever face a chapter names, so a third kind only needs new face names.
- Sub-scores are design, display, performance, keyboard and trackpad, battery and value: `ReviewSection` takes the list as a prop.
- Configurations may name a chip (`Core Ultra 7 155H · 16 GB + 1 TB`); `PricesSection` takes the label function and the column heading.

## Components (`src/components`)

| Component                | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PublicHeader`           | Wordmark with the badge dot plus `SiteNav`. The admin link lives in the footer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `SiteNav` (client)       | Desktop links with an `aria-current` bar, the search link and `ThemeToggle`. Mobile menu closes on route change and on Escape, which returns focus to the button.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ThemeToggle` (client)   | One button named "Dark theme"; `aria-pressed` carries the state. Icons swap in CSS, so they are right before hydration. Follows the system until the reader chooses; keeps other tabs in sync.                                                                                                                                                                                                                                                                                                                                                                                |
| `PhoneTeardown` (client) | Homepage exploded view. The SVG drawing is `role="img"`. The control is a list of `aria-pressed` part buttons with an `aria-live` details panel. Copy lives in `src/lib/teardown.ts`. Loaded through `PhoneTeardownLoader` so it gets its own chunk.                                                                                                                                                                                                                                                                                                                          |
| `PostCard`               | `lead`, `standard` and `compact` variants. Each story is an `<article>` with exactly one link, stretched over the card.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `TopicIndex` (client)    | The `/topic` page, laid out like a phone's contacts list: a condensed letter in the margin of each section (sticky under the header), a letter rail at the thumb edge that marks the section in view (`aria-current="location"`) and jumps letter by letter when a finger slides along it, and a finder that filters the list as you type (`role="status"` count, greyed-out rail letters, a no-match line with a way out). Without JavaScript the list and the rail's jump links still work; only the finder is hidden (`js:` variant). Pure helpers in `src/lib/topics.ts`. |
| `TopicChips`             | Pill links with counts. Screen readers hear "react, 6 stories".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `SearchForm`             | `next/form` GET form to `/search`. Works without JavaScript.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `PageHeader`             | The h1 and standfirst for every non-article page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `TableOfContents`        | Built from the article's h2s (`src/lib/toc.ts`). Shown only with 3 or more sections: a `<details>` on mobile, sticky at `lg` and up.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ShareLinks`             | Plain links (WhatsApp, X, Facebook, LinkedIn, email). No third-party scripts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `LegalDocument`          | Numbered sections with a contents list, used by `/terms` and `/privacy`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `PaginationControls`     | Pill buttons with text labels, and "Page X of Y".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `Breadcrumbs`            | `nav` labelled "Breadcrumb"; the last item is the current page (`aria-current="page"`). Pair it with matching `BreadcrumbList` JSON-LD.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `PhoneCard`              | A phone in a grid, on its poster colours: photo or drawn phone, score badge, launch month, name, key specs and from-price. One stretched link. Not an `<article>`, so it never changes the homepage's story count.                                                                                                                                                                                                                                                                                                                                                            |
| `PhoneIllustration`      | A generic drawn phone (no brand), front or back, in any body colour, with 0–5 rear lenses. Decorative unless given a `title`. Works on the server and the client. Its laptop twin is `LaptopIllustration` (see [Laptop pages](#laptop-pages)).                                                                                                                                                                                                                                                                                                                                |

## Interaction and accessibility rules

- **Focus:** every interactive element shows a 3 px graphite outline on `:focus-visible`. Cards draw it around the whole card (`has-[:focus-visible]`).
- **Targets:** controls are at least 44 px tall (`h-11`, `min-h-11`).
- **Motion:** transitions are limited to colour and transform, and never `transition-all`. Large motion (the teardown explode, the theme crossfade, the reading-progress bar) is skipped under `prefers-reduced-motion`.
- **Forms:** visible labels, hints wired with `aria-describedby`, errors set `aria-invalid`, focus moves to the first invalid field, and success is announced with `role="status"`.
- **Headings:** one h1 per page. Card headings take the level the page needs (`headingLevel`).

## Changing the system

Change a token in `@theme` (`src/app/tokens.css`) and every page follows. If you add a colour, add its contrast ratio to the table above. To change the font, keep it to one variable file. The font competes with the LCP image on first visits (see ADR-011 in `PROJECT_DOCUMENTATION.md`).
