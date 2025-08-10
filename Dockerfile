# Multi-stage Dockerfile for Next.js 14 (App Router) app
# 1) Builder installs deps and builds standalone output
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Environment to speed up installs inside Docker
ENV NODE_ENV=production \
    NPM_CONFIG_PRODUCTION=false \
    NEXT_TELEMETRY_DISABLED=1 \
    CI=1

# Install OS deps required for sharp (used by next/image) and gl libs
# Note: If sharp is not used, these are still harmless and small on Alpine
RUN apk add --no-cache libc6-compat python3 make g++ \
    && ln -sf python3 /usr/bin/python

# Install dependencies using npm ci if package-lock.json exists, otherwise npm install
# First copy only package manifests for better Docker layer caching
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy the rest of the source
COPY . .

# Build the app (Next.js standalone output is enabled in next.config.mjs)
RUN npm run build

# 2) Runner image: copy the standalone server and public assets
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Add a non-root user for security
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# Copy the standalone server, static files, and package.json for runtime
# .next/standalone contains server.js and minimal node_modules
COPY --from=builder /app/.next/standalone ./
# .next/static is needed for the build
COPY --from=builder /app/.next/static ./.next/static
# public assets (favicon, manifest, etc.)
COPY --from=builder /app/public ./public

# Ensure correct permissions
RUN chown -R nextjs:nodejs /app
USER nextjs

# Expose the port and start the server
EXPOSE 3000
CMD ["node", "server.js"]
