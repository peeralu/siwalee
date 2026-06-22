# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Next.js website for a Thai housewarming ceremony (งานทำบุญขึ้นบ้านใหม่) at Siwalee Bangna km.13, on Saturday 18 July 2026 (พ.ศ. 2569). All content is in Thai. App Router + TypeScript, with built-in API routes backed by a hosted MongoDB (Atlas) — requires a Node server (`next start`); it is NOT a static export. No test suite or linter is configured.

## Commands

```bash
npm run dev     # dev server at http://localhost:3000
npm run build   # type-check + production build
npm start       # serve the production build
```

RSVP data lives in a hosted MongoDB (Atlas), so the app is stateless — no local DB file. The connection string is read from `MONGODB_URI` (and optional `MONGODB_DB`, default `siwalee`) in the environment. For local dev, copy `.env.example` → `.env.local` (gitignored) and fill it in; Next loads `.env.local` automatically. To reset all RSVPs, `DELETE /api/guest` (the admin panel's "ล้างทั้งหมด") or drop the `guests` collection. Running via Docker: `docker compose up -d --build` injects `.env.local` into the container.

## Architecture

Three pages sharing the internal REST API (`lib/api.ts` exports `API_URL = '/api/guest'`):

- **`/`** (`app/page.tsx` → `app/InvitationPage.tsx`) — guest-facing invitation: intro, full-viewport hero, light editorial RSVP section (two-column: heading + live attendee counter left, form card right) with gold-gradient confirm button, photo strip/collage/gallery with a shared lightbox, schedule timeline, Google Maps embed, footer.
- **`/guests`** (`app/guests/page.tsx` → `app/guests/GuestsPage.tsx`) — host-facing read-only dashboard: stats (groups coming / total people / not coming), filter tabs, refresh button.
- **`/manage`** (`app/manage/page.tsx` → `app/manage/ManagePage.tsx`) — host-facing editor: search/filter, add (POST), inline edit name/count/isComing (PUT), and delete (DELETE) against the live database. CSS classes are prefixed `mng-` to stay disjoint.

Each page route is a thin server component (metadata + CSS import) wrapping a `'use client'` component that holds all state. Page CSS is plain global CSS imported per route (`app/invitation.css`, `app/guests/guests.css`, `app/manage/manage.css`); shared variables/reset live in `app/globals.css`. Class names are mostly disjoint between the pages — keep it that way (e.g., the guests page uses the `fadeUpCard` keyframe to avoid clashing with the invitation's `fadeUp`).

### API + MongoDB

Route handlers in `app/api/guest/` persist to MongoDB via the `mongodb` driver v6 (`lib/db.ts` — the `connect()` promise is cached on `globalThis` so dev hot reloads and serverless warm invocations reuse one connection pool). Collection: `guests`. Documents: `{ _id, name, count, isComing, createdAt, updatedAt }`.

- `GET /api/guest` — list all guests as `[{ id, name, count, isComing }]` (`id` is the `_id` ObjectId as a string).
- `POST /api/guest` — create RSVP `{ name, count, isComing }`. Upserts by name, case-insensitive via collation `{ locale: 'en', strength: 2 }`: resubmitting the same name updates the doc instead of duplicating. 201 on insert, 200 on update, 400 if name missing.
- `PUT /api/guest/:id` — partial update (name/count/isComing); 404 if not found **or if the id is not a valid ObjectId** (so stale numeric ids from the old SQLite schema fall through to the client's POST fallback).
- `DELETE /api/guest/:id` — delete one; `DELETE /api/guest` — wipe all (used by the admin panel's "ล้างทั้งหมด").

`count` is clamped to 1–30 server-side (`clampCount`). `isComing` is stored as a native boolean; `docToGuest()` maps a doc to the client shape (stringifying `_id` → `id`). The attendee counter sums `count` over guests where `isComing` is true. On the client, if a PUT to a remembered id returns 404 (stale localStorage, or a deleted/wiped doc), the form falls back to POST.

### localStorage conventions (InvitationPage)

- `b_mine6` — the visitor's own RSVP entry; its presence switches the form to the confirmation view and provides the `id` for PUT-based edits. The "← กลับ" button clears it.
- `b_list6` — local mirror of submitted RSVPs; only used to render the admin panel.
- The key names are versioned with a numeric suffix (`...6`) — bump both when making breaking changes to stored shapes.
- Appending `?admin` to `/` shows the admin panel (read via `window.location.search` in an effect — not `useSearchParams`, which would require a Suspense boundary). Its list renders from `b_list6` (localStorage, not the API), so it only lists RSVPs made in that same browser — but its "ล้างทั้งหมด" button wipes the server database via `DELETE /api/guest`.

### Gotchas

- The lightbox derives its index from `ALL_PHOTOS.indexOf(src)`; `ALL_PHOTOS` is the concatenation of `STRIP_PHOTOS + COLLAGE_PHOTOS + GALLERY_PHOTOS` in DOM order — keep those arrays matching the rendered sections.
- A few images in `public/img/` have uppercase `.JPG` extensions (`p27.JPG`, `p28.JPG`, `p30.JPG`). References must match case exactly or they will 404 on case-sensitive hosting.
- Images were downsized to max 1600px for the web; full-resolution originals are backed up outside the repo at `~/Downloads/siwalee-img-originals/`.
- Plain `<img>` tags are used intentionally (CSS-driven grid/cover layouts; images already downsized) — no need to convert to `next/image`.
- `legacy/` holds the original pre-Next.js static HTML files for reference only — they are not served and their relative `img/` paths no longer resolve.

## Page structure notes

- On `/`, the intro section renders **before** the full-viewport hero — this ordering is intentional.
- `/` is mobile-first (sections max-width 560px) and blocks short landscape viewports with a "rotate device" overlay (pure CSS media query).
- Fonts are loaded via a Google Fonts `<link>` in `app/layout.tsx` (Playfair Display, Great Vibes, Noto Serif Thai, Sarabun) — CSS references these family names directly.
