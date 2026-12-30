# Stage 1: build the front end (needs all packages)
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# Stage 2: only the packages the server needs, without type and source map files
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && find node_modules -type f \( -name '*.map' -o -name '*.d.ts' -o -name '*.md' \) ! -iname 'license*' -delete

# Stage 3: small final image. Only the node program itself, because npm and yarn are not needed to run the app
FROM alpine:3.25 AS runner
RUN apk add --no-cache libstdc++ && adduser -D -u 1000 node
COPY --from=prod-deps /usr/local/bin/node /usr/local/bin/node
LABEL description="MarketPulse market dashboard"
ENV NODE_ENV=production PORT=3055
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY server/ ./server/

# Do not run as root
USER node
EXPOSE 3055

# Uses PORT, so it also works when the host (for example Render) chooses the port
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget -q --spider "http://127.0.0.1:${PORT}/api/health" || exit 1

CMD ["node", "server/index.js"]
