import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(4000),
  CORS_ORIGIN: Joi.string().default('http://localhost:3000'),

  DATABASE_URL: Joi.string().required(),

  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),

  JWT_ACCESS_SECRET: Joi.string().min(8).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(8).required(),
  JWT_REFRESH_TTL: Joi.string().default('30d'),
  JWT_REFRESH_TTL_DAYS: Joi.number().default(30),

  GOOGLE_CLIENT_ID: Joi.string().default('stub-client-id'),
  GOOGLE_CLIENT_SECRET: Joi.string().default('stub-client-secret'),
  GOOGLE_CALLBACK_URL: Joi.string().default(
    'http://localhost:4000/auth/google/callback',
  ),

  // Firebase (Google login)
  FIREBASE_PROJECT_ID: Joi.string().optional(),
  FIREBASE_CLIENT_EMAIL: Joi.string().optional(),
  FIREBASE_PRIVATE_KEY: Joi.string().optional(),

  FRONTEND_URL: Joi.string().default('http://localhost:3000'),

  ADMIN_EMAILS: Joi.string().default(''),
});
