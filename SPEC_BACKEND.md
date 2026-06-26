# SPEC_BACKEND.md — OSAGO Sug'urta Platformasi Backend (NestJS)

## 0. Kontekst (Claude Code uchun)

Bu hujjat frontend uchun yozilgan `SPEC.md` (Next.js wizard) bilan **bir xil domen mantig'iga** asoslangan backend API. Frontend wizard'dagi har bir step (Auth → Rezident/Norezident → Avto ma'lumotlari → Haydovchilar → Summary → To'lov → Yakun) ushbu backend'dagi mos endpoint'larga bog'lanadi. Ikkisi alohida repo bo'lishi mumkin, lekin DTO/contract'lar bir-biriga aniq mos kelishi shart — shu sababli pastda har bir endpoint uchun request/response shape aniq ko'rsatilgan.

Bu MVP backend: real to'lov provayderlari (Click/Payme) va real davlat bazasi (texpasport tekshirish) integratsiyasi **stub/mock interfeys** sifatida yoziladi — lekin kod strukturasi shunday qurilishi kerakki, keyinchalik real provayderni ulash faqat bitta service classini almashtirish bilan bo'lsin (Strategy/Adapter pattern).

---

## 1. Tech Stack (qattiq talab)

- **NestJS 10+** (TypeScript, modular monolith arxitektura)
- **PostgreSQL** + **Prisma ORM** (schema-first, migration'lar bilan)
- **Passport.js** — JWT strategy (access + refresh token), Google OAuth20 strategy
- **class-validator + class-transformer** — barcha DTO'larda
- **@nestjs/swagger** — avtomatik API dokumentatsiya (`/api/docs`)
- **@nestjs/config** — environment-based konfiguratsiya (`.env`)
- **Redis** (ioredis) — refresh token blacklist, rate limiting, OTP/session cache
- **BullMQ** — PDF generatsiya va email yuborish uchun background job queue (sinxron emas, polis tasdiqlangandan keyin queue'ga tashlanadi)
- **PDFKit** — polis PDF generatsiyasi (server-side, shablon asosida)
- **@nestjs/throttler** — rate limiting (auth endpoint'lari uchun shart)
- **Jest** — unit testlar (kamida premium-calculator va auth uchun)
- **Docker Compose** — Postgres + Redis + API uchun local dev muhiti

---

## 2. Domen mantiqi — bu backendning "yuragi"

### 2.1 OSAGO narx hisoblash formulasi (real qonunchilik asosida)

Bazaviy stavka × koeffitsientlar formulasi. Bularni `premium-calculator.service.ts`da **sof funksiyalar** sifatida yoz (test qilish oson bo'lishi uchun side-effect'siz):

```
sug'urta summasi = 80,000,000 so'm (2026-yil 1-yanvardan)

bazaviy stavka koeffitsientlari (sug'urta summasiga nisbatan foiz):
  - yengil avtomobil:      0.002  (160,000 so'm)
  - yuk/avtobus/mikroavtobus: 0.0035 (280,000 so'm)
  - mototsikl/traktor:     0.0008 (64,000 so'm taxminiy — aniqlashtirish kerak)

hudud koeffitsienti:
  - Toshkent shahri / Toshkent viloyati: 1.2
  - qolgan 12 viloyat: 1.0

haydovchilar koeffitsienti:
  - cheklangan (1-5 haydovchi): 1.0
  - cheklanmagan (VIP): 2.0

norezident/xorijiy avtomobil koeffitsienti:
  - vaqtincha xorijiy raqamli avto: 2.0 (qisqa muddatli polis, 15-90 kun)

muddat koeffitsienti:
  - 12 oy: 1.0
  - 6 oy: 0.7
  - 15-90 kun (faqat norezident): muddat/365 nisbatida, min 0.15

avariya tarixi koeffitsienti (oldingi shartnomalar asosida, MVP'da har doim 1.0,
  lekin formula joyini ajratib qo'y — kelajakda foydalanuvchi tarixi bazaga ulanadi)

JAMI = sug'urta summasi × bazaviy stavka koeffitsienti
        × hudud koeffitsienti
        × haydovchilar koeffitsienti
        × norezident koeffitsienti (agar tegishli bo'lsa)
        × muddat koeffitsienti
        × avariya tarixi koeffitsienti
```

> **Eslatma**: Bu raqamlar 2026-yil boshidagi ochiq manbalardan yig'ilgan taxminiy qiymatlar — ular Vazirlar Mahkamasi qarori bilan o'zgarishi mumkin. Shuning uchun barcha koeffitsientlarni **bazada saqlanadigan, admin tomonidan tahrirlanadigan `TariffRate` jadvaliga** chiqar — hardcode qilma. Bu MVP uchun ham, kelajak uchun ham to'g'ri arxitektura.

### 2.2 Texpasport tekshirish (mock, lekin real interfeys bilan)

Real hayotda sug'urta kompaniyasi avtomobil ma'lumotlarini IIV/YHXX bazasiga yuboradi va tekshirtiradi. MVP'da bu `VehicleVerificationService` interfeysi orqali mock qilinadi:

```ts
interface VehicleVerificationProvider {
  verify(data: VehicleVerificationInput): Promise<VerificationResult>
}
```

Mock implementatsiya — 1.5s kechikish bilan, plate raqami formatiga qarab har doim `{ valid: true, ownerMatch: true }` qaytaradi (faqat aniq noto'g'ri formatda `valid: false`). Bu Strategy pattern orqali keyinroq real provider bilan almashtiriladi.

### 2.3 To'lov provayderlari (mock, Adapter pattern)

```ts
interface PaymentProvider {
  charge(cardId: string, amountTiyin: number): Promise<PaymentResult>
}
```
MVP'da `MockPaymentProvider` — 2s kechikish, muvaffaqiyat ehtimoli 95% (xato holatini ham frontend test qilishi uchun). Keyinroq `ClickPaymentProvider` / `PaymeProvider` shu interfeysni implement qiladi.

---

## 3. Modul strukturasi

```
/src
  /auth
    auth.module.ts
    auth.controller.ts
    auth.service.ts
    strategies/
      jwt.strategy.ts
      jwt-refresh.strategy.ts
      google.strategy.ts
    dto/
      register.dto.ts
      login.dto.ts
      refresh-token.dto.ts
    guards/
      jwt-auth.guard.ts

  /users
    users.module.ts
    users.service.ts
    users.controller.ts
    dto/update-user.dto.ts

  /policies                     # Sug'urta wizard'ining markazi
    policies.module.ts
    policies.controller.ts
    policies.service.ts
    dto/
      create-vehicle.dto.ts
      create-drivers.dto.ts
      calculate-premium.dto.ts
      confirm-policy.dto.ts
    entities/ (Prisma orqali, lekin tip interfeyslar shu yerda)

  /vehicles
    vehicles.module.ts
    vehicles.service.ts
    vehicle-verification.service.ts   # mock provider
    dto/vehicle.dto.ts

  /drivers
    drivers.module.ts
    drivers.service.ts
    dto/driver.dto.ts

  /tariffs                       # Admin tomonidan boshqariladigan koeffitsientlar
    tariffs.module.ts
    tariffs.service.ts
    premium-calculator.service.ts   # sof funksiyalar, to'liq unit test bilan
    dto/tariff.dto.ts

  /payments
    payments.module.ts
    payments.controller.ts
    payments.service.ts
    providers/
      payment-provider.interface.ts
      mock-payment.provider.ts
    dto/
      add-card.dto.ts
      charge.dto.ts

  /policy-documents
    policy-documents.module.ts
    policy-documents.service.ts       # PDFKit generatsiya
    templates/policy.template.ts

  /common
    /filters
      http-exception.filter.ts
    /interceptors
      response.interceptor.ts          # barcha javoblarni { success, data, error } shaklida wrap qiladi
      logging.interceptor.ts
    /decorators
      current-user.decorator.ts
    /pipes
      validation.pipe.ts (global)

  /config
    configuration.ts
    validation.schema.ts               # .env validatsiya (Joi)

  app.module.ts
  main.ts

/prisma
  schema.prisma
  /migrations
  seed.ts                              # boshlang'ich tariff koeffitsientlari, viloyatlar
```

---

## 4. Ma'lumotlar bazasi sxemasi (Prisma)

```prisma
model User {
  id            String   @id @default(uuid())
  email         String   @unique
  passwordHash  String?
  googleId      String?  @unique
  fullName      String?
  phone         String?
  residencyType ResidencyType?
  refreshTokenHash String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  policies      Policy[]
  cards         SavedCard[]
}

enum ResidencyType {
  RESIDENT
  NON_RESIDENT
}

model Policy {
  id              String       @id @default(uuid())
  userId          String
  user            User         @relation(fields: [userId], references: [id])
  status          PolicyStatus @default(DRAFT)

  vehicleWeightType VehicleWeightType   // OGIR | YENGIL
  plateCountryType  PlateCountryType    // UZ | XORIJ
  plateNumber       String
  techSeries        String
  techNumber        String
  model             String
  vehicleType       String              // yengil avto / yuk avto / mototsikl...
  issuedDate        DateTime
  manufactureYear   Int
  vinNumber         String              // kuzov raqami
  engineNumber      String
  region            String
  ownerPhone        String

  driverMode        DriverMode          // LIMITED | UNLIMITED
  durationMonths    Int                 // 6, 12, yoki kun (norezident uchun)

  basePremium       Int                 // tiyin'da, audit uchun
  finalPremium       Int
  appliedCoefficients Json              // hisob-kitob breakdown saqlanadi (audit/debug uchun)

  verifiedAt        DateTime?
  paidAt            DateTime?
  policyPdfUrl      String?

  drivers           Driver[]
  payment           Payment?

  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}

enum VehicleWeightType { OGIR YENGIL }
enum PlateCountryType { UZ XORIJ }
enum DriverMode { LIMITED UNLIMITED }
enum PolicyStatus { DRAFT PENDING_PAYMENT PAID CONFIRMED CANCELLED }

model Driver {
  id            String   @id @default(uuid())
  policyId      String
  policy        Policy   @relation(fields: [policyId], references: [id])
  fullName      String
  passportSeries String
  passportNumber String
  birthDate     DateTime
}

model SavedCard {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  brand       String   // MASTERCARD | VISA | UZCARD
  last4       String
  holderName  String
  expMonth    Int
  expYear     Int
  tokenRef    String   // real provider token referensi (mock'da random string)
  createdAt   DateTime @default(now())
}

model Payment {
  id          String   @id @default(uuid())
  policyId    String   @unique
  policy      Policy   @relation(fields: [policyId], references: [id])
  cardId      String
  amountTiyin Int
  status      PaymentStatus @default(PENDING)
  providerRef String?
  createdAt   DateTime @default(now())
}

enum PaymentStatus { PENDING SUCCESS FAILED }

model TariffRate {
  id          String   @id @default(uuid())
  key         String   @unique   // masalan: "BASE_YENGIL", "REGION_TASHKENT", "DRIVER_UNLIMITED"
  value       Float
  description String
  updatedAt   DateTime @updatedAt
}
```

---

## 5. API Endpoint kontrakti (frontend wizard bilan 1:1 mos)

Barcha javoblar standart shaklda: `{ success: boolean, data?: T, error?: { code, message } }`. Auth talab qiladigan endpoint'lar `Authorization: Bearer <accessToken>` header bilan.

### Auth
| Method | Endpoint | Tasvir |
|---|---|---|
| POST | `/auth/register` | email, password, fullName |
| POST | `/auth/login` | email, password → accessToken + refreshToken (httpOnly cookie) |
| GET | `/auth/google` | Google OAuth redirect |
| GET | `/auth/google/callback` | OAuth callback, JWT chiqaradi |
| POST | `/auth/refresh` | refreshToken → yangi accessToken |
| POST | `/auth/logout` | refreshToken invalidatsiya (Redis blacklist) |

### Policies (wizard)
| Method | Endpoint | Tasvir |
|---|---|---|
| POST | `/policies` | Yangi draft policy yaratish (residencyType bilan) |
| PATCH | `/policies/:id/vehicle` | Step [4] — avto ma'lumotlari saqlash, backend `VehicleVerificationService` orqali tekshiradi |
| PATCH | `/policies/:id/drivers` | Step [5] — haydovchilar ro'yxati yoki `driverMode: UNLIMITED` |
| GET | `/policies/:id/premium` | Step [6] — joriy ma'lumotlar asosida narx hisoblash (breakdown bilan) |
| POST | `/policies/:id/confirm` | Step [6]→[7] — policy'ni `PENDING_PAYMENT` holatiga o'tkazish |
| GET | `/policies/:id` | To'liq policy ma'lumotini olish (review uchun) |
| GET | `/policies` | Foydalanuvchining barcha polislari ro'yxati (dashboard uchun) |

### Payments
| Method | Endpoint | Tasvir |
|---|---|---|
| GET | `/payments/cards` | Saqlangan kartalar ro'yxati |
| POST | `/payments/cards` | Yangi karta qo'shish (mock tokenization) |
| DELETE | `/payments/cards/:id` | Kartani o'chirish |
| POST | `/policies/:id/pay` | Tanlangan karta bilan to'lov — muvaffaqiyatli bo'lsa policy `PAID` → background job PDF generatsiya qiladi → `CONFIRMED` |

### Policy Documents
| Method | Endpoint | Tasvir |
|---|---|---|
| GET | `/policies/:id/pdf` | Generatsiya qilingan PDF'ni stream qiladi (yoki signed URL qaytaradi) |

### Tariffs (admin, ixtiyoriy MVP'dan keyin)
| Method | Endpoint | Tasvir |
|---|---|---|
| GET | `/tariffs` | Joriy koeffitsientlar ro'yxati |
| PATCH | `/tariffs/:key` | Admin tomonidan koeffitsient yangilash |

---

## 6. Auth xavfsizlik talablari (muhim — oldingi loyihada SimpleJWT bilan muammo bo'lgan, shuni takrorlamaslik kerak)

- Access token — qisqa umr (15 daqiqa), faqat `Authorization` header orqali
- Refresh token — uzun umr (30 kun), **httpOnly + secure cookie**da, bazada hash holida saqlanadi (xom holda emas)
- Refresh endpoint **har doim** eski refresh token'ni invalidatsiya qilib, yangisini chiqarishi kerak (rotation) — token replay hujumidan himoya
- Har bir mobil/web client uchun refresh token'lar alohida saqlanishi kerak (agar kelajakda mobil app qo'shilsa, 404/mismatch muammosi oldindan oldini olish uchun **alohida `RefreshToken` jadvali**, `User.refreshTokenHash` emas — single-session cheklovidan qochish):

```prisma
model RefreshToken {
  id        String   @id @default(uuid())
  userId    String
  tokenHash String
  expiresAt DateTime
  revokedAt DateTime?
  deviceInfo String?
  createdAt DateTime @default(now())
}
```
- 401 xato holatlarida har doim aniq error code qaytarish (`TOKEN_EXPIRED`, `TOKEN_INVALID`, `TOKEN_REVOKED`) — frontend shu kodlar asosida silent-refresh yoki logout qiladi.
- Rate limiting: `/auth/login` va `/auth/register` — 5 ta urinish/daqiqa per IP (`@nestjs/throttler`).

---

## 7. Validatsiya qoidalari (DTO darajasida, class-validator)

- `plateNumber` — `plateCountryType`ga qarab conditional regex (`UZ`: `^\d{2}[A-Z]\d{3}[A-Z]{2}$` ga yaqin; `XORIJ`: erkin, min 4 belgi)
- `vinNumber` (kuzov raqami) — 17 belgili VIN format yoki mahalliy format, uppercase normalize
- `manufactureYear` — joriy yildan katta bo'lmasligi, 1970 dan kichik bo'lmasligi
- `ownerPhone` — `+998XXXXXXXXX` formatida
- `drivers` array — `driverMode === LIMITED` bo'lsa min 1, max 5; `UNLIMITED` bo'lsa array bo'sh bo'lishi kerak (backend buni qattiq tekshiradi, frontend xatosiga ishonmaydi)
- Karta raqami — Luhn algoritmi bilan server tomonida ham tekshiriladi (frontend validatsiyasiga ishonib bo'lmaydi)

---

## 8. Background job'lar (BullMQ)

- `policy-pdf-generation` queue — to'lov muvaffaqiyatli bo'lgach trigger bo'ladi, PDFKit bilan polis shablonini to'ldiradi, faylni saqlaydi (local `/storage` yoki S3-compatible — MVP'da local), `Policy.policyPdfUrl` yangilanadi
- `policy-confirmation-email` queue — PDF tayyor bo'lgach foydalanuvchiga email yuboradi (MVP'da real email provider shart emas, console.log bilan mock qiling, lekin queue strukturasi to'g'ri bo'lsin)

---

## 9. Xato boshqarish va logging

- Global `HttpExceptionFilter` — barcha xatolarni `{ success: false, error: { code, message } }` shaklida normallashtiradi
- `LoggingInterceptor` — har bir request/response vaqtini va statusini log qiladi (production'da Pino logger'ga almashtirish mumkin, MVP'da Nest default logger yetarli)
- Business-logic xatolari uchun custom exception classlar: `VehicleVerificationFailedException`, `InsufficientDriversException`, `PaymentDeclinedException` — har biri aniq HTTP status va error code bilan

---

## 10. Testing talablari

- `premium-calculator.service.spec.ts` — barcha koeffitsient kombinatsiyalari uchun unit test (kamida 8 test case: yengil/yuk, Toshkent/viloyat, cheklangan/cheklanmagan, rezident/norezident)
- `auth.service.spec.ts` — register/login/refresh flow uchun unit test (Prisma mock bilan)
- `policies.controller` uchun kamida 1 e2e test (to'liq wizard flow: create → vehicle → drivers → premium → confirm → pay)

---

## 11. Bajarilish tartibi (Claude Code uchun amaliy reja)

1. **Loyiha skeleton** — `nest new`, Prisma init, Docker Compose (postgres+redis), `.env.example`
2. **Prisma schema** — yuqoridagi modellarni yoz, migration yarat, `seed.ts` bilan boshlang'ich `TariffRate` qiymatlarini va 14 viloyat ro'yxatini to'ldir
3. **Common infra** — global exception filter, response interceptor, validation pipe, Swagger setup
4. **Auth modul** — JWT + refresh rotation + Google strategy (stub client ID bilan ham ishlaydigan holatda)
5. **Tariffs + PremiumCalculator** — sof funksiya, to'liq unit test bilan birinchi navbatda yoz (bu eng kritik business logic)
6. **Vehicles + VehicleVerificationService** (mock provider)
7. **Policies modul** — to'liq wizard endpoint zanjiri
8. **Drivers modul**
9. **Payments modul** — SavedCard CRUD + MockPaymentProvider
10. **Policy Documents** — PDFKit shablon + BullMQ job
11. **E2E test** — to'liq wizard flow
12. **Swagger dokumentatsiyasini tekshirish** — `/api/docs` orqali barcha endpoint'lar to'g'ri ko'rsatilishi kerak

Har bir modulni yozgandan keyin `npm run test` va `npm run build` orqali tekshir. Placeholder/"TODO" qoldirma.

---

## 12. Qabul qilish mezonlari (Definition of Done)

- [ ] To'liq wizard flow backend orqali end-to-end ishlaydi (Postman/Swagger orqali sinab ko'riladi)
- [ ] Premium calculator barcha koeffitsient kombinatsiyalari uchun to'g'ri natija beradi va unit test bilan qoplangan
- [ ] JWT auth — access/refresh rotation to'g'ri ishlaydi, eski refresh token qayta ishlatilganda 401 qaytaradi
- [ ] Barcha DTO'larda server-side validatsiya frontend validatsiyasiga ishonmaydi (xavfsizlik)
- [ ] PDF generatsiya queue orqali ishlaydi, fayl haqiqatda yaratiladi va yuklab olinadi
- [ ] Swagger `/api/docs` to'liq va aniq
- [ ] `npm run build` va `npm run test` xatosiz o'tadi
