import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
	@ApiProperty({ example: 'ok', description: 'Service health status' })
	status!: 'ok';

	@ApiProperty({
		example: 'indexa-mini-api',
		description: 'Service identifier',
	})
	service!: 'indexa-mini-api';

	@ApiProperty({
		example: '2026-01-01T00:00:00.000Z',
		description: 'ISO 8601 timestamp of the response',
	})
	timestamp!: string;
}
