# MiniBlog — Final Audit, Repair, Optimization & Redesign Report

Date: 2026-12-11 · Scope: local only (`~/workspace/miniblog`), nothing pushed or deployed.
Method: full source inspection of every frontend page/component and backend
route/controller/model, baseline lint/build/test runs, then fixes, then
re-verification (lint, unit + integration tests, production build, seeded
local stack, smoke script). No live database, Cloudinary, or email account was
used; integration tests ran against an in-memory MongoDB.

## 1. Project architecture overview

- **Frontend** (`frontend/`): React 19 + Vite 7 + React Router 7 + Tailwind
  CSS 3, Axios, Lucide icons, React Hot Toast. Routes: `/` Home, `/posts`
  listing, `/posts/:id` article (now slug-or-id), `/login`, `/register`,
  protected `/create-post`, `/posts/:id/edit` (new), `/dashboard`, catch-all
  404 (new). Route-level code splitting via `React.lazy`.
- **Backend** (`backend/`): Express 5 + Mongoose 8 / MongoDB, JWT (Bearer),
  bcryptjs, Multer memory uploads → Cloudinary. `app.js` holds the Express
  app (importable for tests/serverless); `server.js` only listens when run
  directly. API: `/api/auth`, `/api/posts`, `/api/stories`,
  `/api/newsletter`, `/api/health`, plus `/sitemap.xml` and `/robots.txt`.
- **Models**: User (now with `role`, `bookmarks`), Post and Story (slug,
  category, status draft/published/scheduled, scheduled/published dates, SEO
  fields), Subscriber (new). Legacy fields (`published` boolean, comments,
  files, likes, views) preserved; no destructive migration — new fields have
  defaults and old documents without `status` are treated as published.
- **Deployment files** (unchanged, not exercised): root/backend `vercel.json`.
- **Repo weight**: ~48 MB, mostly 24 MB of committed upload images (one is
  18 MB) and ~30 historical report Markdown files at the root.

## 2. Problems discovered

Severity counts: **Critical 2 · High 9 · Medium 14 · Low 8** (33 total).

### Critical
1. **Mass assignment on post update** — `PUT /api/posts/:id` passed `req.body`
   straight to `findByIdAndUpdate`; an author could rewrite `author`,
   `likes`, `views`, `comments`. (`backend/controllers/postController.js`)
2. **Fake functionality presented as real** — newsletter signup was a
   `setTimeout` simulation; Dashboard settings buttons (Edit Profile,
   Notifications, Privacy, Help) did nothing; article menu
   Bookmark/Subscribe/Report only showed toasts. (Home, Dashboard,
   PostDetails)

### High
3. **Cover images broken** — frontend prefixed absolute Cloudinary URLs with
   `VITE_API_URL`; article page never rendered the cover at all.
4. **Story uploads saved `/uploads/undefined`** — memory storage has no
   `filename`, but story controller built a disk path from it.
5. **Silent upload loss** — Cloudinary failures were caught and ignored; the
   post published without its image and the user was never told.
6. **No rate limiting anywhere** (auth brute force), 50 MB JSON bodies,
   50 MB uploads including video/audio/office docs, no security headers,
   `X-Powered-By` exposed, error responses leaked internal messages/stacks,
   health endpoint leaked `NODE_ENV`.
7. **Author email exposed** in every public post/story payload
   (`populate('author', 'username email')`).
8. **No draft privacy concept for posts** and stories list exposed drafts via
   `?published=false`; any visitor could enumerate unpublished stories.
9. **Server listened on port 5000 during tests** (import side effect) —
   Jest warned about open handles; also breaks serverless imports.
10. **Broken auth UX**: 401 interceptor redirected failed logins to `/login`
    (reload loop risk), login returned 400, duplicate registration 400,
    email case-sensitivity allowed duplicate accounts, 6-char passwords,
    30-day tokens with no issuer/audience, deleted users still passed
    `protect` (null user).
11. **No search/filter/sort/pagination** — listing fetched every post;
    Dashboard fetched all posts and filtered client-side.

### Medium
12. No 404 route; unknown URLs rendered a blank page inside the layout.
13. No edit-post UI at all (API existed); delete button only visible on
    hover (unusable on touch/keyboard).
14. Home `error` state set but never rendered; no retry anywhere; Posts had
    no error state; loading was a bare spinner (layout shift).
15. Inconsistent design systems per page: blue/sky/slate + gradients vs the
    gold/bone/charcoal editorial palette; dark-mode classes with no toggle
    and no dark background; `font-display`/`text-primary`/`bg-bone` classes
    that don't exist in the Tailwind config; global `* { transition }`.
16. SEO absent: `<title>frontend</title>`, Vite favicon, no meta description,
    Open Graph, canonical, sitemap, robots, structured data, slugs, or
    breadcrumbs; multiple/conflicting heading levels.
17. Accessibility: labels not associated with inputs, no `autocomplete`,
    icon buttons without labels, no skip link, no visible-focus design,
    small touch targets, comment box unlabelled, modal without dialog
    semantics/Escape, mobile nav missing entirely (links just hidden).
18. Performance: single 449 kB JS bundle (143 kB gzip) including
    framer-motion for fade-ins; Google Fonts `@import` (render-blocking,
    third-party); unused deps (date-fns, clsx, tailwind-merge, concurrently
    in frontend; axios in backend; puppeteer + speed-insights at root).
19. Validation gaps: empty comments accepted, tags stored as one
    comma-joined string from the editor (`formData.append('tags', array)`),
    no length limits, invalid ObjectIds → 500, like/comment on any post,
    read time hardcoded "6 min read", share URLs unencoded, `window.open`
    without `noopener`.
20. CORS allowlist hardcoded to stale preview URLs; PATCH missing from
    allowed methods.
21. Only 1 backend test (health); frontend lint failed with 10 errors.
22. Dead/scratch code: `backend/test.js`, `tmp_request.js`,
    `patch_server_db_log.js`, `tools/*` puppeteer scripts,
    `frontend/tools/browser_logs.json` (contained a local Windows path),
    template SVGs.
23. CI ran Node 18 (backend engines say 24) and never linted or ran
    frontend tests.
24. No footer; navbar "Our Story" linked to `/`; search icon imported unused.
25. Uploads served statically with no cache/nosniff headers; committed
    uploads not gitignored.

### Low
26. Duplicate hero comment, duplicated auth validation logic, `Layout`
    importing unused `Navbar`, PostCard unused icon imports.
27. `calculateReadTime('')` counted 1 word; word count split on empty string.
28. Register password-strength meter implied policy that didn't exist.
29. `start.js` duplicated `server.js` with a second DB connection path.
30. README described Framer Motion and a Windows path; frontend README was
    the Vite template.
31. `.env.example` files incomplete (no Cloudinary in root, no CORS/site URL).
32. Views incremented by read-modify-write (race) on stories; posts never
    incremented views at all.
33. Comment list keyed by array index; author could be null → crash risk
    (`post.author.username` unguarded in cards/home).

## 3. Problems fixed

All Critical and High items, and Medium/Low items except those listed in
§12. Highlights:

- **Allowlist updates** for posts/stories; author/likes/views/comments can
  never be mass-assigned (regression-tested).
- **Every visible element works**: newsletter persists to a `Subscriber`
  collection (idempotent, rate-limited); bookmark is a real toggle stored on
  the user; dashboard settings replaced by working Profile + Admin tabs;
  fake Subscribe/Report menu removed; comment delete, edit post, admin role
  management implemented.
- **Images**: absolute URLs never prefixed; cover shown on article + cards +
  featured; story covers upload via the same Cloudinary path as posts;
  upload failures return an explicit 503 (not configured) / 400 (bad type)
  instead of silently dropping files.
- **Security**: security headers, HSTS in production, `x-powered-by` off,
  1 MB JSON limit, 10 MB upload limit, cover = images only, attachments =
  images/PDF/text, magic-byte signature verification, rate limits
  (auth 30/15 min, writes 120/15 min, newsletter 10/hour), CORS from
  `CLIENT_URLS` env + localhost + production origin, author email no longer
  populated publicly, error handler never leaks internals, health no longer
  leaks env, uploads static with `nosniff`/cache/dotfiles denied.
- **Auth**: normalized lowercase email/username, 8-char minimum for new
  passwords (existing logins unaffected), bcrypt cost 12, dummy-hash compare
  for unknown emails (timing), 401/409 semantics, 7-day JWT with
  issuer/audience, deleted-user rejection, optional-auth for draft preview.
- **Visibility**: draft/scheduled posts & stories are 404 to everyone except
  owner/admin; scheduled posts go live automatically by time comparison.
- **Discovery**: server-side search (regex-escaped), tag/category/author
  filters, sort (newest/oldest/popular), pagination with `X-Total-Count`
  headers; `/posts/mine` and `/posts/bookmarks` endpoints.
- **Server** only listens when run directly; app split into `app.js`.
- Dead scratch files and unused dependencies removed (documented in §4/§9);
  committed uploads kept (they are user data) but gitignored going forward.

## 4. UI/UX improvements

- One design system: warm bone background, charcoal text, saffron-gold
  accent (accessible shades), Georgia serif display + system sans (no
  webfont download), shared `.btn-primary/.btn-secondary/.input/.label/
  .card/.chip/.icon-btn` components, consistent radius/shadows/spacing.
- New footer with real navigation; navbar with active states, search entry,
  username, and a working mobile menu (Escape to close).
- Home: editorial hero, featured story, latest grid, real newsletter form,
  skeleton loading, error state with retry, empty state.
- Posts: search + sort + filter chips synced to the URL, pagination.
- Article: breadcrumbs, cover figure, tags, attachments, like/bookmark/share
  with pressed states, owner edit/delete, responses with delete, related
  stories, real read time/views.
- Editor (create + edit shared): cover preview/remove, summary, category,
  tags, publish/draft/schedule, SEO fields with counters, attachments,
  preview mode, local autosave for new stories, inline validation.
- Dashboard: stats (published/drafts/views/likes/responses), story list with
  status badges and always-visible edit/delete, bookmarks tab, profile tab,
  admin users table with role switching.
- Auth: one shared accessible form, show/hide password, redirect-back
  (`?next=`) after login, honest note that email password reset is not
  configured. 404 page and a React error boundary added.
- Removed framer-motion animations (bundle + motion sensitivity); respects
  `prefers-reduced-motion`.

## 5. Backend improvements

- `app.js`/`server.js` split; central error handler (Multer, validation,
  duplicate-key, body-too-large, bad JSON mapped to clean statuses).
- Shared content utilities: slugify, tag normalization (string/array/JSON),
  regex escaping, pagination clamping, input validation, unique-slug
  generation, public-visibility query.
- Atomic view increments and like/bookmark toggles (`$inc`, `$addToSet`,
  `$pull`); slug-or-id lookup; comment create returns 201; comment delete
  with ownership rules; admin-only user list + role change (self-change
  blocked); profile username update.
- Stories API brought to parity: slug, category, status/scheduling, search,
  pagination, draft privacy, working cover uploads, legacy `published`
  boolean still accepted and mapped.
- `npm run smoke`: credential-free end-to-end check on in-memory Mongo.

## 6. Database improvements

- Indexes: slug (unique, sparse), author, status, status+createdAt,
  tags+createdAt, text index on title/description/content/tags.
- Schema validation: lengths, username pattern, role enum, status enum,
  comment max 1000 chars, lowercase/trim normalization.
- No destructive migration: new fields default safely; legacy documents
  without `status` remain publicly visible; existing `published:false`
  stories stay hidden.
- Note: creating the unique slug index on a database that already contains
  duplicate/missing slugs is safe (sparse), but two legacy posts manually
  given the same slug would block index creation — check before deploying.
- The first admin must be promoted once directly in MongoDB (see README);
  after that, roles are managed in the dashboard.

## 7. Security improvements

OWASP-oriented pass: broken access control (ownership/admin checks on every
mutation, draft privacy, admin gate), injection (regex escaping, Mongoose
queries only, allowlists), XSS (React escaping everywhere; no
`dangerouslySetInnerHTML`; plain-text rendering of content), auth (above),
file uploads (type allowlist + magic bytes + size/count limits + Cloudinary
hosting), rate limiting, security headers, CORS allowlist via env, secrets
only from environment (`.env.example` updated, no values in code/report),
error-message hygiene. JWTs remain in `localStorage` (existing architecture);
moving to httpOnly cookies is listed in §12/§14 because it changes the
cross-origin deployment contract. CSRF risk is low with Bearer-token auth
(no cookies), which is why no CSRF token was added.

## 8. SEO improvements

- Real `<title>`, meta description, theme-color, robots meta, favicon,
  Open Graph + Twitter cards, WebSite JSON-LD in `index.html`.
- Per-page client-side SEO hook: title, description, canonical, OG/Twitter,
  and Article JSON-LD (headline, author, dates, image) on story pages;
  editor SEO title/description fields feed it.
- Clean slug URLs with old ObjectId URLs still working; breadcrumbs with
  category links; tag/category internal linking; related stories.
- Dynamic `/sitemap.xml` (published stories with lastmod) and `/robots.txt`
  from the API; static `frontend/public/robots.txt` for the frontend host.
- Semantic HTML: one `h1` per page, `article/header/footer/nav/time`,
  meaningful alt text (decorative card images use empty alt inside
  aria-hidden links to avoid duplicate announcements).
- Limitation: this is still a client-rendered SPA — crawlers that don't run
  JavaScript see the static defaults only. SSR/prerendering is the top
  future SEO step (§14). Set `SITE_URL` so sitemap URLs use the frontend
  origin, and point the production robots.txt Sitemap line at the API's
  absolute `/sitemap.xml` URL.

## 9. Performance improvements

- Main JS bundle **449 kB → 295 kB** (gzip 143 → 98 kB); routes split into
  lazy chunks (Home 5.9 kB, Dashboard 8.6 kB, editor 11.5 kB, …); CSS
  39.4 → 26.3 kB. Removed framer-motion, date-fns, clsx, tailwind-merge,
  frontend concurrently, backend axios, root puppeteer/speed-insights.
- No Google Fonts request; system font stacks. Images lazy-loaded with
  async decoding except the featured/article hero (`fetchPriority=high`);
  aspect-ratio boxes prevent CLS; skeleton grids instead of spinners.
- API: pagination caps payloads, list endpoints exclude comments, lean
  queries, indexes (§6), sitemap cached 1 h, uploads cached 7 d.
- Not measured: real Lighthouse/Core Web Vitals need a deployed URL and a
  browser; not claimed here.

## 10. Responsive design improvements

- Mobile menu, fluid type scale, grids collapse 3→2→1 columns, editor and
  auth forms single-column with 44 px minimum touch targets, dashboard
  table scrolls horizontally on small screens, filter/search bar stacks.
- Accessibility (WCAG 2.2 AA aim): skip link, associated labels,
  `aria-invalid`/`aria-describedby` on errors, labelled icon buttons,
  `aria-pressed` toggles, `aria-expanded` menu, focus-visible outlines,
  reduced-motion support, semantic landmarks. Measured contrast: body text
  12.9:1, secondary text 5.4:1, gold links 6.1:1 on bone, white on charcoal
  buttons 13.8:1.
- Verified by build + code inspection and a local seeded stack; **not**
  verified on a real phone/tablet or with a screen reader — that remains a
  manual check for Waha (see §12).

## 11. Tests executed and actual results

Baseline (before changes): frontend lint **10 errors**; frontend build OK
(449 kB JS); backend **1/1** test passed but Jest reported open handles
(server listening during tests).

After changes, actually executed locally on 2026-12-11:

| Check | Command | Result |
|---|---|---|
| Frontend lint | `npm run lint` | ✅ 0 errors, 0 warnings |
| Frontend unit tests | `npm test` (node:test) | ✅ 4/4 (image-URL resolution, slug paths, excerpt) |
| Frontend production build | `npm run build` | ✅ built, route-split chunks, main 295 kB / 98 kB gzip |
| Backend tests | `npm test` (Jest + Supertest + in-memory Mongo) | ✅ **28/28**, 3 suites, clean exit |
| Backend smoke | `npm run smoke` | ✅ 8/8 (health, register, create+slug, search, detail, newsletter, sitemap, robots) |
| Seeded local stack | API on in-memory Mongo + `vite preview` | ✅ health connected, 3 seeded stories listed by slug, sitemap contains story URLs, preview routes `/`, `/posts`, article, `/login`, `/register`, `/dashboard`, unknown path all served 200 (SPA shell) |

Backend integration coverage includes: auth validation/duplicate/login/
timing-safe failure, admin gate, post create/slug/tags, draft + scheduled
privacy, search/tag/pagination headers, view increments, ownership 403s,
mass-assignment regression, like/bookmark toggles, comment validation +
delete, upload 503 without Cloudinary, non-image cover rejection, story
lifecycle + draft hiding, newsletter idempotency, admin user list/roles,
CORS rejection, security headers, JSON 404, robots/sitemap.

Not executed: `npm audit` (registry audit endpoint returned an error in this
environment — retry before deploy), Lighthouse, real-device/screen-reader
checks, live MongoDB Atlas / Cloudinary / Vercel behavior, email delivery.

## 12. Remaining issues

| # | Severity | Location | Cause | Recommended solution |
|---|---|---|---|---|
| 1 | Medium | Auth token storage | JWT in `localStorage` is XSS-readable | Move to httpOnly refresh cookie + short-lived access token; needs same-site/proxy decision for the split Vercel deployment |
| 2 | Medium | SEO | Client-rendered SPA; non-JS crawlers see defaults | Prerender public routes or SSR (e.g. Vite SSG) and serve per-story meta from the server |
| 3 | Medium | Password recovery | No email provider configured | Add transactional email (provider + verified domain), then reset-token flow; UI already states this honestly |
| 4 | Medium | Newsletter sending | Subscribers are stored, nothing sends mail | Connect an email provider; add unsubscribe links before first send |
| 5 | Low | Rate limiter | In-memory, per-instance | Shared store (Redis/Upstash) if scaled beyond one instance; set `TRUST_PROXY=true` behind a trusted proxy |
| 6 | Low | Repo size | 24 MB committed uploads (one 18 MB), ~30 old report files | Move images to Cloudinary and purge from git history if desired; archive old reports under `docs/archive/` (not done — Waha's call, history rewrite) |
| 7 | Low | Stories UI | Stories API is complete but has no dedicated frontend pages (posts are the UI surface) | Either build story pages or retire the API; kept for backward compatibility |
| 8 | Low | Categories | Free-text category, no management UI | Category collection + admin CRUD if the taxonomy grows |
| 9 | Low | Comments | No moderation queue/reporting | Admin comment moderation if spam appears |
| 10 | Info | Verification gaps | No real device, screen reader, Lighthouse, or live-service checks in this pass | Manual phone/tablet check + Lighthouse on staging before launch |

## 13. External configuration requirements

Nothing here was created or paid for; these are needed only when Waha
chooses to deploy:

- `MONGO_URI` — MongoDB (Atlas or local) connection string.
- `JWT_SECRET` — long random secret (rotating it logs everyone out; note old
  30-day tokens without issuer/audience stop working after this update, so
  existing users must log in again once).
- `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`
  — required for cover/attachment uploads; without them uploads return 503.
- `CLIENT_URLS` — extra CORS origins (production frontend URL if it changes).
- `SITE_URL` — public frontend origin for sitemap/robots absolute URLs.
- `VITE_API_URL` (frontend) — only if the API is on a different origin.
- Email provider account + verified sending domain — only for password
  reset and actually sending the newsletter.
- First admin: one-time `role: "admin"` update in MongoDB (see README).

## 14. Recommendations for future development

1. Prerender/SSR public pages for SEO and social previews (biggest win).
2. httpOnly-cookie session with refresh rotation; add email verification and
   password reset once an email provider exists.
3. Image pipeline: Cloudinary transformations (responsive `srcset`, WebP/
   AVIF, width caps) and migrate the 24 MB of committed uploads.
4. Decide the Stories surface (UI pages vs retirement) to avoid two parallel
   content models; consider merging into Posts with a `type` field later.
5. Admin: comment moderation, subscriber list/export, category management,
   basic analytics from existing views/likes data.
6. Observability: structured logging + error tracking; uptime check on
   `/api/health`; run `npm audit` in CI.
7. E2E browser tests (Playwright) for the main journeys once staging exists;
   add Lighthouse CI budgets.
8. Content features if wanted: author profile pages, follow authors,
   reading lists — only with real backend support, no placeholder UI.
