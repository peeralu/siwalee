# syntax=docker/dockerfile:1

# Next.js 15 (App Router) server with better-sqlite3 (native module).
# NOT a static export — runs the standalone Node server, so a Node runtime is
# required. Debian-slim base = glibc, so better-sqlite3 uses prebuilt binaries.
# Uses `output: 'standalone'` (next.config.mjs) to ship only traced files,
# keeping the runtime image small (~200MB instead of full node_modules).

# ---- Base -------------------------------------------------------------------
FROM node:22-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- Dependencies -----------------------------------------------------------
# better-sqlite3 ships prebuilt glibc binaries, so npm ci downloads a ready
# .node addon on this Debian (glibc) base — no compiler toolchain required.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- Build ------------------------------------------------------------------
FROM deps AS builder
COPY . .
RUN npm run build

# ---- Runner -----------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Standalone bundle = server.js + the minimal node_modules Next traced
# (includes the better-sqlite3 native addon).
COPY --from=builder /app/.next/standalone ./
# static/ and public/ are NOT part of the standalone bundle — copy explicitly,
# or CSS/JS chunks and the photo assets would 404.
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# SQLite lives here (created on first API call at /app/data/guests.db).
# Declared as a volume so RSVPs survive container restarts.
RUN mkdir -p /app/data && chown -R node:node /app
USER node
VOLUME ["/app/data"]

EXPOSE 3000
CMD ["node", "server.js"]
