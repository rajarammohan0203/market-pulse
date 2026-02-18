# ─────────────────────────────────────────────
# Stage 1: Install ALL Dependencies (for build)
# ─────────────────────────────────────────────
FROM node:22-alpine AS deps

WORKDIR /app

# Copy only package files first (better layer caching)
COPY package.json package-lock.json ./

# Install all dependencies (including devDependencies needed for Vite build)
RUN npm ci --ignore-scripts

# ─────────────────────────────────────────────
# Stage 2: Build Frontend (Vite)
# ─────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build the frontend (output → /app/dist)
RUN npm run build

# ─────────────────────────────────────────────
# Stage 3: Production Dependencies Only
# ─────────────────────────────────────────────
FROM node:20-alpine AS prod-deps

WORKDIR /app

COPY package.json package-lock.json ./

# Install ONLY production dependencies (no devDeps)
RUN npm ci --omit=dev --ignore-scripts && \
    npm cache clean --force && \
    # Remove unnecessary files from node_modules to shrink size
    find node_modules -name "*.md" -delete 2>/dev/null; \
    find node_modules -name "*.ts" ! -name "*.d.ts" -delete 2>/dev/null; \
    find node_modules -name "LICENSE*" -delete 2>/dev/null; \
    find node_modules -name "CHANGELOG*" -delete 2>/dev/null; \
    find node_modules -name "*.map" -delete 2>/dev/null; \
    find node_modules -name "test" -type d -exec rm -rf {} + 2>/dev/null; \
    find node_modules -name "tests" -type d -exec rm -rf {} + 2>/dev/null; \
    find node_modules -name "__tests__" -type d -exec rm -rf {} + 2>/dev/null; \
    find node_modules -name "example" -type d -exec rm -rf {} + 2>/dev/null; \
    find node_modules -name "examples" -type d -exec rm -rf {} + 2>/dev/null; \
    find node_modules -name "docs" -type d -exec rm -rf {} + 2>/dev/null; \
    true

# ─────────────────────────────────────────────
# Stage 4: Minimal Production Runtime
# ─────────────────────────────────────────────
FROM node:20-alpine AS runner

LABEL maintainer="MarketPulse"
LABEL description="Real-time market monitoring dashboard"

# Security: non-root user
RUN addgroup --system --gid 1001 appgroup && \
    adduser --system --uid 1001 appuser

WORKDIR /app

# Copy only production node_modules (no devDeps)
COPY --from=prod-deps /app/node_modules ./node_modules

# Copy backend server
COPY server/ ./server/

# Copy built frontend from builder stage
COPY --from=builder /app/dist ./dist

# Copy package.json (needed for ESM "type": "module")
COPY package.json ./

# Security: set ownership
RUN chown -R appuser:appgroup /app

USER appuser

# Only one port needed — Express serves both API and static files
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3001/api/market-data || exit 1

# Single process — Express serves API + static frontend
CMD ["node", "server/index.js"]
