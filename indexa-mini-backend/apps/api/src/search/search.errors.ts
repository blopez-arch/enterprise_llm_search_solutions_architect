import { HttpException, HttpStatus } from '@nestjs/common';

export type SearchErrorCode =
	| 'UNAUTHORIZED'
	| 'FORBIDDEN'
	| 'SEARCH_EMPTY_INPUT'
	| 'SEARCH_QUERY_TOO_SHORT'
	| 'SEARCH_INVALID_LIMIT'
	| 'SEARCH_INVALID_PERIOD'
	| 'SEARCH_INVALID_DATE_RANGE'
	| 'SEARCH_LEXICAL_UNAVAILABLE'
	| 'SEARCH_SEMANTIC_UNAVAILABLE'
	| 'SEARCH_INTERNAL_ERROR';

const DEFAULT_STATUS_BY_CODE: Record<SearchErrorCode, HttpStatus> = {
	UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
	FORBIDDEN: HttpStatus.FORBIDDEN,
	SEARCH_EMPTY_INPUT: HttpStatus.BAD_REQUEST,
	SEARCH_QUERY_TOO_SHORT: HttpStatus.BAD_REQUEST,
	SEARCH_INVALID_LIMIT: HttpStatus.BAD_REQUEST,
	SEARCH_INVALID_PERIOD: HttpStatus.BAD_REQUEST,
	SEARCH_INVALID_DATE_RANGE: HttpStatus.BAD_REQUEST,
	SEARCH_LEXICAL_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
	SEARCH_SEMANTIC_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
	SEARCH_INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};

export class SearchHttpException extends HttpException {
	constructor(
		readonly code: SearchErrorCode,
		message: string,
		traceId: string,
		status: HttpStatus = DEFAULT_STATUS_BY_CODE[code],
		details?: unknown,
	) {
		super(
			{
				errorCode: code,
				message,
				details,
				error: { code, message, details },
				correlationId: traceId,
				traceId,
				status,
			},
			status,
		);
	}
}
