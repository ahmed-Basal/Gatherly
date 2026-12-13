import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientAppUrl: process.env.CLIENT_APP_URL || 'http://localhost:3000',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  seedEnabled: process.env.SEED_ENABLED === 'true',
  jwt: {
    accessSecret:
      process.env.JWT_ACCESS_SECRET || 'dev-access-secret-must-be-changed-in-production-32chars',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-must-be-changed-in-production-32chars',
    accessTtl: process.env.JWT_ACCESS_TTL || '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL || '7d',
  },
  redisUrl: process.env.REDIS_URL || 'redis://:gatherly_redis_password@localhost:6380',
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },
  mail: {
    brevoApiKey: process.env.BREVO_API_KEY || '',
    fromEmail: process.env.MAIL_FROM_EMAIL || 'noreply@gatherly.dev',
    fromName: process.env.MAIL_FROM_NAME || 'Gatherly',
    smtpHost: process.env.SMTP_HOST || 'localhost',
    smtpPort: parseInt(process.env.SMTP_PORT || '1025', 10),
    smtpUser: process.env.SMTP_USERNAME || '',
    smtpPass: process.env.SMTP_PASSWORD || '',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  bullBoard: {
    user: process.env.BULL_BOARD_USER || 'admin',
    password: process.env.BULL_BOARD_PASSWORD || 'gatherly_admin_queues',
  },
}));
