import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';

/**
 * To'liq wizard flow e2e: register -> create -> vehicle -> drivers ->
 * premium -> confirm -> add card -> pay -> pdf.
 *
 * ESLATMA: Bu test ishlaydigan PostgreSQL va Redis talab qiladi:
 *   docker compose up -d postgres redis
 *   npm run prisma:migrate
 *   npm run test:e2e
 */
describe('OSAGO wizard flow (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let policyId: string;
  let cardId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = () => ({ Authorization: `Bearer ${accessToken}` });

  it('register', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `e2e_${Date.now()}@test.com`,
        password: 'password123',
        fullName: 'E2E Test',
      })
      .expect(201);
    expect(res.body.success).toBe(true);
    accessToken = res.body.data.accessToken;
    expect(accessToken).toBeDefined();
  });

  it('create draft policy', async () => {
    const res = await request(app.getHttpServer())
      .post('/policies')
      .set(auth())
      .send({ residencyType: 'RESIDENT', durationMonths: 12 })
      .expect(201);
    policyId = res.body.data.id;
    expect(res.body.data.status).toBe('DRAFT');
  });

  it('PATCH vehicle', async () => {
    await request(app.getHttpServer())
      .patch(`/policies/${policyId}/vehicle`)
      .set(auth())
      .send({
        vehicleWeightType: 'YENGIL',
        plateCountryType: 'UZ',
        plateNumber: '01A123BB',
        techSeries: 'AAF',
        techNumber: '1234567',
        model: 'Chevrolet Cobalt',
        vehicleType: 'yengil-avto',
        issuedDate: '2020-05-12',
        manufactureYear: 2020,
        vinNumber: 'XTA210940L1234567',
        engineNumber: 'A15SMS1234567',
        region: 'toshkent-shahri',
        ownerPhone: '+998901234567',
      })
      .expect(200);
  });

  it('PATCH drivers (limited)', async () => {
    await request(app.getHttpServer())
      .patch(`/policies/${policyId}/drivers`)
      .set(auth())
      .send({
        driverMode: 'LIMITED',
        drivers: [
          {
            fullName: 'Akbarov Jamshid',
            passportSeries: 'AA',
            passportNumber: '1234567',
            birthDate: '1990-01-15',
          },
        ],
      })
      .expect(200);
  });

  it('GET premium', async () => {
    const res = await request(app.getHttpServer())
      .get(`/policies/${policyId}/premium`)
      .set(auth())
      .expect(200);
    // Toshkent (×1.2) yengil avto: 160000 * 1.2 = 192000
    expect(res.body.data.total).toBe(192000);
  });

  it('confirm policy', async () => {
    const res = await request(app.getHttpServer())
      .post(`/policies/${policyId}/confirm`)
      .set(auth())
      .expect(201);
    expect(res.body.data.status).toBe('PENDING_PAYMENT');
  });

  it('add card', async () => {
    const res = await request(app.getHttpServer())
      .post('/payments/cards')
      .set(auth())
      .send({
        holderName: 'JAMSHID AKBAROV',
        cardNumber: '4111111111111111',
        expMonth: 9,
        expYear: 27,
        cvv: '123',
      })
      .expect(201);
    cardId = res.body.data.id;
    expect(res.body.data.last4).toBe('1111');
  });

  it('pay policy', async () => {
    const res = await request(app.getHttpServer())
      .post(`/policies/${policyId}/pay`)
      .set(auth())
      .send({ cardId });
    // Mock provider ~5% rad etishi mumkin — ikkala holatni ham qabul qilamiz
    if (res.status === 201) {
      expect(['PAID', 'CONFIRMED']).toContain(res.body.data.status);
    } else {
      expect(res.body.error.code).toBe('PAYMENT_DECLINED');
    }
  });
});
