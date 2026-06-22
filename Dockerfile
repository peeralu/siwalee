# syntax=docker/dockerfile:1

# Next.js 15 (App Router) server. RSVP data lives in a hosted MongoDB (Atlas),
# so the container is stateless — no volume, no native modules (the mongodb
# driver is pure JS). NOT a static export: API routes need the Node server.
# Uses `output: 'standalone'` (next.config.mjs) to ship only traced files,
# keeping the runtime image small (~200MB instead of full node_modules).
#
# Runtime requires MONGODB_URI in the environment (see .env.example / compose).

# ---- Base -------------------------------------------------------------------
FROM node:22-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- Dependencies -----------------------------------------------------------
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

# Standalone bundle = server.js + the minimal node_modules Next traced.
COPY --from=builder /app/.next/standalone ./
# static/ and public/ are NOT part of the standalone bundle — copy explicitly,
# or CSS/JS chunks and the photo assets would 404.
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["node", "server.js"]
