import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

/** Configuração comum à aplicação real e aos testes de integração. */
export function configurarApp(app: INestApplication): void {
  const expresso = app as NestExpressApplication;
  // Número de proxies confiáveis à frente da API (Vercel + Render em produção),
  // para que o limite de requisições enxergue o IP real do cliente.
  expresso.set('trust proxy', Number(process.env.TRUST_PROXY ?? 0));
  expresso.disable('x-powered-by');

  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const origens = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origem) => origem.trim())
    .filter(Boolean);
  app.enableCors({ origin: origens.length > 0 ? origens : false, credentials: true });

  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Aprova Aí — API')
      .setDescription(
        'Plataforma de solicitação e análise de crédito. Valores monetários em centavos (inteiros); ' +
          'taxas em pontos-base ao mês (199 = 1,99% a.m.). Autentique-se em POST /auth/login e use o ' +
          'accessToken no botão Authorize.',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, documento, { customSiteTitle: 'Aprova Aí — API' });
}
