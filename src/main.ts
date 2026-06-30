import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.use(helmet());
  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Ruxsat etilgan origin'lar (vergul bilan ajratilgan, oxiridagi "/" e'tiborga olinmaydi)
  const allowedOrigins = (config.get<string>('corsOrigin') ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      cb: (err: Error | null, allow?: boolean) => void,
    ) => {
      const clean = origin?.replace(/\/$/, '');
      // origin yo'q (curl/server-to-server) yoki ro'yxatda bo'lsa — ruxsat
      if (!origin || allowedOrigins.includes(clean as string)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
  });

  // Swagger — faqat production bo'lmagan muhitlarda
  if (config.get<string>('nodeEnv') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('OSAGO Sug\'urta API')
      .setDescription(
        'OSAGO (TVEJMQS) majburiy avtomobil sug\'urtasi platformasi backend API',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = config.get<number>('port') ?? 4000;
  await app.listen(port);
  logger.log(`🚀 Server: http://localhost:${port}`);
  logger.log(`📚 Swagger: http://localhost:${port}/api/docs`);
}

void bootstrap();
