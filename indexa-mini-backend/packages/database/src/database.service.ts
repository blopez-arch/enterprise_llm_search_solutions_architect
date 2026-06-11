import {
	Injectable,
	Logger,
	OnModuleDestroy,
	OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from './generated/prisma/client';

function parseDatabaseUrl(url: string) {
	const match = url.match(
		/^postgresql:\/\/([^:]+):(.+)@([^:/?]+):?(\d+)?\/([^?]+)/,
	);
	if (!match) {
		throw new Error(
			'DATABASE_URL must follow: postgresql://user:password@host:port/database',
		);
	}
	const [, user, password, host, port, database] = match;
	return {
		host,
		port: port ? Number(port) : 5432,
		user,
		password,
		database,
	};
}

/**
 * Transversal database service that encapsulates PrismaClient initialization
 * with the Prisma 6+ driver adapter pattern (pg + PrismaPg).
 *
 * All repositories consume this service — never PrismaClient directly.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
	private readonly logger = new Logger(DatabaseService.name);
	private _client!: PrismaClient;

	get client(): PrismaClient {
		return this._client;
	}

	async onModuleInit(): Promise<void> {
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const pg = require('pg');
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const { PrismaPg } = require('@prisma/adapter-pg');

		if (!process.env.DATABASE_URL) {
			throw new Error(
				'DATABASE_URL environment variable is missing or undefined.',
			);
		}

		const dbUrl = parseDatabaseUrl(process.env.DATABASE_URL);
		const pool = new pg.Pool({
			host: dbUrl.host,
			port: dbUrl.port,
			database: dbUrl.database,
			user: dbUrl.user,
			password: dbUrl.password,
		});
		const adapter = new PrismaPg(pool);
		this._client = new PrismaClient({ adapter } as any);

		this.logger.log('Database connected');
	}

	async onModuleDestroy(): Promise<void> {
		if (this._client) {
			await this._client.$disconnect();
			this.logger.log('Database disconnected');
		}
	}
}
