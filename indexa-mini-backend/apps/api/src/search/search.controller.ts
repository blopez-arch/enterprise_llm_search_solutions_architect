import {
	Body,
	Controller,
	Headers,
	HttpCode,
	HttpStatus,
	Post,
} from '@nestjs/common';
import {
	ApiBadRequestResponse,
	ApiBody,
	ApiCookieAuth,
	ApiHeader,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
	ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
	CurrentUser,
	OptionalAuth,
	SESSION_COOKIE_NAME,
	type AuthenticatedUser,
} from '@indexa/security';
import { SearchRequestDto } from './dto/search-request.dto';
import { SearchResponseDto } from './dto/search-response.dto';
import { SearchService } from './search.service';

@ApiTags('search')
@ApiCookieAuth(SESSION_COOKIE_NAME)
@Controller('search')
export class SearchController {
	constructor(private readonly searchService: SearchService) {}

	@Post()
	@OptionalAuth()
	@HttpCode(HttpStatus.OK)
	@ApiOperation({
		summary: 'Search indexed documents',
		description:
			'Runs semantic, lexical, or hybrid enterprise document search for the authenticated user.',
	})
	@ApiBody({ type: SearchRequestDto })
	@ApiHeader({
		name: 'x-correlation-id',
		required: false,
		description: 'Optional caller-provided correlation identifier.',
	})
	@ApiHeader({
		name: 'x-trace-id',
		required: false,
		description:
			'Optional caller-provided trace identifier. Takes precedence over x-correlation-id.',
	})
	@ApiOkResponse({
		type: SearchResponseDto,
		description: 'Search results returned.',
	})
	@ApiBadRequestResponse({ description: 'Invalid search request.' })
	@ApiUnauthorizedResponse({
		description:
			'Missing or invalid session cookie when anonymous search is disabled, or invalid bearer token.',
	})
	async search(
		@Body() body: SearchRequestDto,
		@CurrentUser() user: AuthenticatedUser | undefined,
		@Headers('x-correlation-id') correlationId?: string,
		@Headers('x-trace-id') traceId?: string,
	): Promise<SearchResponseDto> {
		return this.searchService.search(body, traceId ?? correlationId, user);
	}
}
