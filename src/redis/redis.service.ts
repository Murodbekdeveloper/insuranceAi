import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * ioredis ustidan yupqa qatlam — refresh/access token denylist, OTP va
 * session cache uchun. Redis mavjud bo'lmasa ham ilova ishdan chiqmaydi
 * (xatolar log qilinadi).
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    this.client = new Redis({
      host: this.config.get<string>('redis.host'),
      port: this.config.get<number>('redis.port'),
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });
    this.client.on('error', (err) => {
      this.logger.warn(`Redis ulanish xatosi: ${err.message}`);
    });
    this.client.connect().catch((err: Error) => {
      this.logger.warn(`Redis ulanib bo'lmadi: ${err.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.quit().catch((err: Error) => {
      this.logger.warn(`Redis quit xatosi: ${err.message}`);
    });
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      this.logger.warn(`Redis set xatosi: ${(err as Error).message}`);
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (err) {
      this.logger.warn(`Redis get xatosi [${key}]: ${(err as Error).message}`);
      return null;
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err) {
      this.logger.warn(`Redis del xatosi [${key}]: ${(err as Error).message}`);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await this.client.exists(key)) === 1;
    } catch (err) {
      this.logger.warn(
        `Redis exists xatosi [${key}]: ${(err as Error).message}`,
      );
      return false;
    }
  }
}
