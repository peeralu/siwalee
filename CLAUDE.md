# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Next.js website for a Thai housewarming ceremony (งานทำบุญขึ้นบ้านใหม่) at Siwalee Bangna km.13, on Saturday 18 July 2026 (พ.ศ. 2569). All content is in Thai. App Router + TypeScript, with built-in API routes backed by SQLite — requires a Node server (`next start`); it is NOT a static export. No test suite or linter is configured.

## Commands

```bash
npm run dev     # dev server at http://localhost:3000
npm run build   # type-check + production build
npm start       # serve the production build
```

The SQLite database is created on first API call at `data/guests.db` (gitignored). Delete that file to reset all RSVPs.

## Architecture

Two pages sharing the internal REST API (`lib/api.ts` exports `API_URL = '/api/guest'`):

- **`/`** (`app/page.tsx` → `app/InvitationPage.tsx`) — guest-facing invitation: intro, full-viewport hero, light editorial RSVP section (two-column: heading + live attendee counter left, form card right) with gold-gradient confirm button, photo strip/collage/gallery with a shared lightbox, schedule timeline, Google Maps embed, footer.
- **`/guests`** (`app/guests/page.tsx` → `app/guests/GuestsPage.tsx`) — host-facing dashboard: stats (groups coming / total people / not coming), filter tabs, refresh button.

Each page route is a thin server component (metadata + CSS import) wrapping a `'use client'` component that holds all state. Page CSS is plain global CSS imported per route (`app/invitation.css`, `app/guests/guests.css`); shared variables/reset live in `app/globals.css`. Class names are mostly disjoint between the two pages — keep it that way (e.g., the guests page uses the `fadeUpCard` keyframe to avoid clashing with the invitation's `fadeUp`).

### API + SQLite

Route handlers in `app/api/guest/` persist to SQLite via `better-sqlite3` (`lib/db.ts` — connection cached on `globalThis` to survive dev hot reloads, WAL mode, table auto-created):

- `GET /api/guest` — list all guests as `[{ id, name, count, isComing }]`.
- `POST /api/guest` — create RSVP `{ name, count, isComing }`. Upserts by name (COLLATE NOCASE): resubmitting the same name updates the row instead of duplicating. 400 if name missing.
- `PUT /api/guest/:id` — partial update (name/count/isComing); 404 if not found.
- `DELETE /api/guest/:id` — delete one; `DELETE /api/guest` — wipe all (used by the admin panel's "ล้างทั้งหมด", which now clears the database, not just localStorage).

`count` is clamped to 1–30 server-side (`clampCount`). The DB stores `is_coming` as 0/1; `rowToGuest()` maps rows to the client shape. The attendee counter sums `count` over guests where `isComing` is true. On the client, if a PUT to a remembered id returns 404 (stale localStorage after a server wipe), the form falls back to POST.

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
