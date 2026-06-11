export { PrismaClient } from './generated/prisma/client';
export type * from './generated/prisma/client';
export * from './generated/prisma/enums';

export { DatabaseService } from './database.service';
export { DatabaseModule } from './database.module';
export {
	UserRepository,
	GoogleIdentityRepository,
	AuthSessionRepository,
	RoleRepository,
} from './repositories';

export type DatabaseConnectionStatus = 'not-configured' | 'connected' | 'error';
