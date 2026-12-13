# Self-hosted alternative to Vercel. Builds Next.js "standalone" output
# (server + only the node_modules it needs) into a small non-root image.
#   docker build -t cms-ai --build-arg NEXT_PUBLIC_SITE_URL=https://blog.example.com --build-arg DATABASE_URL=... .
#   docker run -p 3000:3000 --env-file .env.production cms-ai
# DATABASE_URL must be reachable at build time: public pages are pre-rendered.
# NEXT_PUBLIC_SITE_URL is required: canonical links, the sitemap and share images
# are fixed at build time, so the build stops when it is empty.
# Put a CDN in front: HTML is sent with s-maxage=3600, stale-while-revalidate=86400.

FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:20-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG DATABASE_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
# Without it every absolute URL in the image would point at http://localhost:3000.
RUN test -n "$NEXT_PUBLIC_SITE_URL" || { echo "Missing build argument: pass --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain (the site's public origin)." >&2; exit 1; }
RUN DATABASE_URL="$DATABASE_URL" npm run build

FROM node:20-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl && addgroup -S nodejs -g 1001 && adduser -S nextjs -u 1001 -G nodejs
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/robots.txt >/dev/null || exit 1
CMD ["node", "server.js"]
