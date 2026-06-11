import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { AccessRoleTag } from '@indexa/contracts';

export class AuthMeResponseDto {
	@ApiProperty({
		description: 'Stable subject identifier for the authenticated user.',
		example: 'google-oauth2|1234567890',
	})
	readonly sub!: string;

	@ApiProperty({
		description: 'Authenticated user email address.',
		example: 'ana@example.com',
	})
	readonly email!: string;

	@ApiProperty({
		description: 'Display name for the authenticated user.',
		example: 'Ana Perez',
	})
	readonly displayName!: string;

	@ApiProperty({
		description: 'Access roles assigned to the authenticated user.',
		example: ['operacion'],
		isArray: true,
		type: String,
	})
	readonly roles!: readonly AccessRoleTag[];

	@ApiPropertyOptional({
		description: 'Optional avatar URL for the authenticated user.',
		example: 'https://lh3.googleusercontent.com/a/example',
	})
	readonly avatarUrl?: string;
}
