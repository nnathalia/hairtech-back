import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  // Documentação da API só fica disponível fora de produção
  if (!isProduction) {
    // Gera o documento OpenAPI (continua usando @nestjs/swagger)
    const config = new DocumentBuilder()
      .setTitle('Hairtech API')
      .setDescription('API do sistema Hairtech')
      .setVersion('1.0')
      .addServer(`http://localhost:${port}`, 'Local')
      .addTag('Saúde', 'Status da API e do banco de dados')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);

    // JSON do OpenAPI (útil para importar no Insomnia, Postman, front etc.)
    app.getHttpAdapter().get('/docs/json', (_req, res) => {
      res.json(document);
    });

    // Interface do Scalar
    app.use(
      '/docs',
      apiReference({
        content: document,
        theme: 'purple',
        pageTitle: 'Hairtech API - Docs',
      }),
    );
  }

  await app.listen(port);
  console.log(`API: http://localhost:${port}`);
  if (!isProduction) {
    console.log(`Docs: http://localhost:${port}/docs`);
  }
}
void bootstrap();
