# --- Build bosqichi ---
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

# --- Run bosqichi ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate

COPY --from=builder /app/dist ./dist

EXPOSE 4000
# Migration deploy + start (tariff koeffitsientlari TariffsService'da default fallback bilan keladi)
CMD npx prisma migrate deploy; node dist/main.js
