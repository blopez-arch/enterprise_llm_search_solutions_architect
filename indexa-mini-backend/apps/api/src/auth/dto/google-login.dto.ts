import { ApiProperty } from '@nestjs/swagger';

export class GoogleLoginDto {
	@ApiProperty({
		description: 'Google ID token obtained from frontend Google Sign-In.',
		example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...',
	})
	readonly idToken!: string;
}
