# OSAGO Backend — NestJS + Prisma

O'zbekiston OSAGO (TVEJMQS) majburiy avtomobil sug'urtasi platformasi backend API.
Frontend (`../web` — Next.js wizard) bilan 1:1 mos endpoint kontrakti.

## Tech stack

- **NestJS 11** (modular monolith, TypeScript)
- **PostgreSQL + Prisma ORM** (migration'lar bilan)
- **Passport JWT** — access + refresh token **rotation**, Google OAuth20
- **class-validator / class-transformer** — barcha DTO'larda server-side validatsiya
- **@nestjs/swagger** — `/api/docs`
- **Redis (ioredis)** — token denylist / cache
- **BullMQ** — PDF generatsiya va email background job'lari
- **PDFKit** — server-side polis PDF
- **@nestjs/throttler** — auth rate limiting (5/daqiqa)
- **Jest** — unit testlar (premium-calculator + auth)
- **Docker Compose** — Postgres + Redis + API

## Tezkor start (local dev)

```bash
# 1. Bog'liqliklar
npm install

# 2. Infra (Postgres + Redis)
docker compose up -d postgres redis

# 3. .env tayyorlash
cp .env.example .env

# 4. Migration + seed
npm run prisma:migrate      # jadvallarni yaratadi
npm run prisma:seed         # tariff koeffitsientlarini yuklaydi

# 5. Ishga tushirish
npm run start:dev           # http://localhost:4000
```

To'liq stack (API ham konteynerda):

```bash
docker compose up --build
```

## Buyruqlar

```bash
npm run build         # TypeScript build
npm run start:dev     # watch rejimda
npm run test          # unit testlar (21 ta)
npm run test:e2e      # to'liq wizard flow (Postgres+Redis kerak)
npm run prisma:studio # DB UI
```

## API kontrakti

Barcha javoblar: `{ success: boolean, data?, error?: { code, message } }`.
Swagger: **http://localhost:4000/api/docs**

### Auth (`/auth`)
`POST /register` · `POST /login` · `POST /refresh` · `POST /logout` ·
`GET /google` · `GET /google/callback`

- Access token: 15 daqiqa (`Authorization: Bearer`)
- Refresh token: 30 kun, **httpOnly cookie**, bazada **hash** holida (`RefreshToken` jadvali)
- **Rotation**: har refresh'da eski token bekor qilinadi; replay'da `TOKEN_REVOKED` (401) + barcha sessiyalar bekor qilinadi
- Error kodlar: `TOKEN_EXPIRED` · `TOKEN_INVALID` · `TOKEN_REVOKED`

### Policies — wizard (`/policies`)
| Method | Endpoint | Wizard step |
|---|---|---|
| POST | `/policies` | Draft yaratish (rezident turi) |
| PATCH | `/policies/:id/vehicle` | [4] Avto + texpasport tekshiruvi |
| PATCH | `/policies/:id/drivers` | [5] Haydovchilar (LIMITED 1-5 / UNLIMITED) |
| GET | `/policies/:id/premium` | [6] Narx breakdown |
| POST | `/policies/:id/confirm` | [6→7] PENDING_PAYMENT |
| POST | `/policies/:id/pay` | [7] To'lov → PAID → PDF queue → CONFIRMED |
| GET | `/policies/:id/pdf` | [8] PDF stream |
| GET | `/policies` · `/policies/:id` | Dashboard / review |

### Payments (`/payments`)
`GET /cards` · `POST /cards` · `DELETE /cards/:id`

### Tariffs (`/tariffs`)
`GET /tariffs` · `PATCH /tariffs/:key` (admin)

## Domen mantiqi

### Narx formulasi (`tariffs/premium-calculator.service.ts`)
Sof funksiyalar, barcha koeffitsientlar **bazadagi `TariffRate`** jadvalidan (hardcode emas):

```
JAMI = sug'urta_summasi(80M) × bazaviy_stavka × hudud × haydovchilar
        × muddat × avariya_tarixi [× norezident]
```

Misol: yengil avto, Toshkent (×1.2), cheklangan, 12 oy → **192 000 so'm**.
13 ta unit test barcha kombinatsiyalarni qoplaydi.

### Mock provayderlar (Strategy / Adapter pattern)
- `VehicleVerificationService` — texpasport tekshiruvi (1.5s, real IIV/YHXX o'rniga)
- `MockPaymentProvider` — to'lov (2s, ~95% muvaffaqiyat). `PAYMENT_PROVIDER`
  token orqali ulanadi — real Click/Payme provayderi faqat shu bitta satrni almashtiradi.

## Xavfsizlik

- Barcha DTO'lar server-side validatsiya qilinadi (frontend'ga ishonilmaydi):
  conditional plate regex, VIN, manufactureYear, telefon, haydovchilar soni,
  karta **Luhn** algoritmi.
- Global `ValidationPipe` (whitelist + forbidNonWhitelisted + transform).
- Global `HttpExceptionFilter` — barcha xatolar `{ success, error: { code, message } }`.

## Struktura

```
src/
  auth/         # JWT rotation, Google, guards, strategies
  users/        # profil
  policies/     # wizard markaziy zanjiri + DTO'lar
  vehicles/     # VehicleVerificationService (mock)
  drivers/
  tariffs/      # premium-calculator (sof funksiya) + TariffRate
  payments/     # SavedCard CRUD + MockPaymentProvider (Adapter)
  policy-documents/  # PDFKit + BullMQ processorlar
  common/       # filter, interceptor, decorator, exceptions, validators
  config/       # configuration + Joi validation
  prisma/  redis/
prisma/         # schema, migrations, seed
test/           # e2e
```
