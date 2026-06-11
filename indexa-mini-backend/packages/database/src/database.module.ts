import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import {
	UserRepository,
	GoogleIdentityRepository,
	AuthSessionRepository,
	RoleRepository,
} from './repositories';

const repositories = [
	UserRepository,
	GoogleIdentityRepository,
	AuthSessionRepository,
	RoleRepository,
];

@Global()
@Module({
	providers: [DatabaseService, ...repositories],
	exports: [DatabaseService, ...repositories],
})
export class DatabaseModule {}
