import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
	const app = await NestFactory.create(AppModule);
	const port = Number(process.env.PORT ?? 3000);

	// Cookie parser for session cookies
	app.use(cookieParser(process.env.COOKIE_SECRET ?? 'dev-cookie-secret'));

	// CORS for frontend
	app.enableCors({
		origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
		credentials: true,
	});

	const swaggerConfig = new DocumentBuilder()
		.setTitle('Indexa Mini API')
		.setDescription(
			'Backend API for Indexa Mini semantic enterprise search',
		)
		.setVersion('0.1.0')
		.addCookieAuth('indexa_sid')
		.addBearerAuth()
		.build();

	const document = SwaggerModule.createDocument(app, swaggerConfig);
	SwaggerModule.setup('docs', app, document);

	await app.listen(port);
}

void bootstrap();
