import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { corsOrigins } from './common/config/cors';
import { dataPath } from './common/paths';
import { clientIpMiddleware } from './common/client-ip';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = new Logger('Bootstrap');

  // Behind nginx / a load balancer, so req.ip (rate limits, audit log) is the real client.
  const trustProxy = process.env.TRUST_PROXY ?? '1';
  app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  app.disable('x-powered-by');
  // When the host's proxy names the visitor in its own header (CLIENT_IP_HEADER), use that.
  app.use(clientIpMiddleware());

  app.use(
    helmet({
      // Uploaded avatars and chat images are loaded by the frontend from another origin.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Chat attachments are private: served only through signed links (GET /api/chat/files/:name).
  app.use('/uploads/chats', (_req: unknown, res: { status: (n: number) => { end: () => void } }) => res.status(404).end());
  // Avatars and website pictures (random, unguessable names). Receipts are private and not served here.
  app.useStaticAssets(dataPath('uploads'), {
    prefix: '/uploads/',
    dotfiles: 'deny',
    index: false,
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });

  app.enableCors({ origin: corsOrigins(), credentials: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix('api');

  if (process.env.NODE_ENV !== 'production' || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('EPR Church Management System API')
      .setDescription('System API for Eglise Presbyterienne au Rwanda')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  app.enableShutdownHooks();
  const port = process.env.PORT || 4000;
  await app.listen(port, process.env.HOST || '0.0.0.0');
  logger.log(`Listening on port ${port}; allowed origins: ${corsOrigins().join(', ')}`);
}

bootstrap();
