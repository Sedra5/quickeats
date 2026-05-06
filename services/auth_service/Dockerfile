# -----------------------------
# Stage 1: Builder
# -----------------------------
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# -----------------------------
# Stage 2: Production Dependencies
# -----------------------------
FROM node:20-alpine AS deps
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# -----------------------------
# Stage 3: Runner (Image finale)
# -----------------------------
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app

USER node

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./

EXPOSE 3001

CMD ["node", "dist/main.js"]