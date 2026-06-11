import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@indexa/security';
import { HealthResponseDto } from './dto/health-response.dto';

@ApiTags('health')
@Controller('health')
export class HealthController {
	@Public()
	@Get()
	@ApiOperation({
		summary: 'Health check',
		description: 'Returns current service health status',
	})
	@ApiOkResponse({
		type: HealthResponseDto,
		description: 'Service is healthy',
	})
	getHealth(): HealthResponseDto {
		return {
			status: 'ok',
			service: 'indexa-mini-api',
			timestamp: new Date().toISOString(),
		};
	}
}
