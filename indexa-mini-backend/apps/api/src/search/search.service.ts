import {
	createSemanticVectorSearchClient,
	createVertexEmbeddingClient,
	lexicalSearch,
	loadEmbeddingConfig,
	loadSemanticSearchConfig,
	semanticSearch,
	type LexicalSearchCandidate,
	type LexicalSearchFilters,
	type SemanticSearchDeps,
	type SemanticSearchResult,
} from '@indexa/ai';
import {
	ACCESS_ROLE_TAGS,
	BUSINESS_DOMAINS,
	SENSITIVITY_CLASSIFICATIONS,
	type AccessRoleTag,
	type BusinessDomain,
	type SensitivityClassification,
} from '@indexa/contracts';
import { DatabaseService } from '@indexa/database';
import { createCorrelationId } from '@indexa/observability';
import {
	DocumentAccessPolicyService,
	type AuthenticatedUser,
} from '@indexa/security';
import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
	type SearchFiltersDto,
	type SearchMode,
	type SearchRequestDto,
} from './dto/search-request.dto';
import {
	type SearchResponseDto,
	type SearchResponseMode,
	type SearchResultDto,
	type SearchResultMetadataDto,
	type SearchResultSource,
} from './dto/search-response.dto';
import { RerankerService } from './relevance/reranker.service';
import { ScoringService } from './relevance/scoring.service';
import {
	RERANKING_ENABLED,
	RERANK_BLEND_WEIGHTS,
	RERANK_TIMEOUT_MS,
	RERANK_TOP_K,
	SEARCH_DEFAULT_LIMIT,
	SEARCH_DEFAULT_OFFSET,
	SEARCH_ALLOW_ANONYMOUS,
	SEARCH_MAX_LIMIT,
	SEARCH_MIN_QUERY_LENGTH,
	SEARCH_SCORE_WEIGHTS,
	SEARCH_SEMANTIC_TIMEOUT_MS,
} from './search.constants';
import { SearchHttpException, type SearchErrorCode } from './search.errors';

interface SearchExecutionContext {
	readonly traceId: string;
	readonly query?: string;
	readonly filters: SearchFiltersDto;
	readonly limit: number;
	readonly offset: number;
	readonly fetchLimit: number;
	readonly requestedMode: SearchMode;
	readonly includeScoreBreakdown: boolean;
	readonly requestValidationLatencyMs: number;
	readonly user: AuthenticatedUser;
	readonly roles: readonly AccessRoleTag[];
}

interface RetrieverTimings {
	lexicalLatencyMs?: number;
	semanticLatencyMs?: number;
	mergeLatencyMs?: number;
	authorizationLatencyMs?: number;
	auditLatencyMs?: number;
}

interface CandidateAccumulator {
	chunkId?: string;
	documentId?: string;
	driveFileId?: string;
	vectorId?: string;
	title?: string;
	snippet?: string | null;
	lexicalScore?: number;
	semanticScore?: number;
	metadata: Partial<SearchResultMetadataDto>;
	driveUrl?: string | null;
	sources: SearchResultSource[];
}

interface SearchPrismaClient {
	readonly $queryRaw: Parameters<typeof lexicalSearch>[0]['$queryRaw'];
	readonly semanticChunk: {
		findMany(args: unknown): Promise<SemanticChunkEnrichmentRow[]>;
	};
	readonly auditEvent?: {
		create(args: unknown): Promise<unknown>;
	};
	readonly tenant?: {
		findFirst(args: unknown): Promise<{ tenantId: string } | null>;
	};
}

interface SemanticChunkEnrichmentRow {
	readonly chunkId: string;
	readonly documentId: string;
	readonly text: string;
	readonly pageStart?: number | null;
	readonly pageEnd?: number | null;
	readonly heading?: string | null;
	readonly document: {
		readonly sensitivity?: string | null;
		readonly sourceFile: {
			readonly driveFileId?: string | null;
			readonly sharedDriveId?: string | null;
			readonly folderId?: string | null;
			readonly name?: string | null;
			readonly path?: string | null;
			readonly mimeType?: string | null;
			readonly webViewLink?: string | null;
		};
		readonly client?: {
			readonly clientId?: string | null;
			readonly legalName?: string | null;
			readonly shortName?: string | null;
			readonly rfc?: string | null;
		} | null;
		readonly fiscalPeriod?: {
			readonly fiscalYear?: number | null;
			readonly fiscalMonth?: number | null;
		} | null;
		readonly documentCategory?: {
			readonly code?: string | null;
			readonly domain?: string | null;
			readonly defaultSensitivity?: string | null;
		} | null;
	};
}

interface EnrichmentRecord {
	chunkId: string;
	documentId: string;
	driveFileId?: string | null;
	title?: string | null;
	snippet?: string;
	driveUrl?: string | null;
	metadata: Partial<SearchResultMetadataDto>;
}

const SEARCH_SNIPPET_MAX_LENGTH = 280;

const VALID_ROLE_SET = new Set<string>(ACCESS_ROLE_TAGS);
const PRIVILEGED_ROLES = new Set<AccessRoleTag>(['direccion', 'superadmin']);
const BUSINESS_DOMAIN_SET = new Set<string>(BUSINESS_DOMAINS);
const SENSITIVITY_CLASSIFICATION_SET = new Set<string>(
	SENSITIVITY_CLASSIFICATIONS,
);
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

@Injectable()
export class SearchService {
	private readonly logger = new Logger(SearchService.name);
	private semanticDeps?: SemanticSearchDeps;

	constructor(
		private readonly prisma: DatabaseService,
		private readonly documentAccessPolicy: DocumentAccessPolicyService,
		private readonly scoringService: ScoringService,
		private readonly rerankerService: RerankerService,
	) {}

	async search(
		request: SearchRequestDto,
		traceId: string = createCorrelationId(),
		user?: AuthenticatedUser,
	): Promise<SearchResponseDto> {
		const totalStartedAt = Date.now();
		const baseCtx = this.normalizeRequest(request, traceId, totalStartedAt);
		const auth = this.requireAuthorizedSearchUser(user, baseCtx.traceId);
		const ctx: SearchExecutionContext = { ...baseCtx, ...auth };
		const timings: RetrieverTimings = {};
		let deniedResultCount = 0;

		try {
			let lexicalCandidates: LexicalSearchCandidate[] | undefined;
			let semanticResult: SemanticSearchResult | undefined;
			let fallback: { used: boolean; reason?: string } | undefined;

			if (ctx.requestedMode === 'lexical' || !ctx.query) {
				lexicalCandidates = await this.runLexical(ctx, timings);
			} else if (ctx.requestedMode === 'semantic') {
				semanticResult = await this.runSemantic(ctx, timings);
				if (semanticResult.fallback?.used) {
					throw new SearchHttpException(
						'SEARCH_SEMANTIC_UNAVAILABLE',
						'Semantic search is unavailable',
						ctx.traceId,
					);
				}
			} else {
				const [lexicalOutcome, semanticOutcome] =
					await Promise.allSettled([
						this.runLexical(ctx, timings),
						this.runSemantic(ctx, timings),
					]);

				if (lexicalOutcome.status === 'fulfilled') {
					lexicalCandidates = lexicalOutcome.value;
				}

				if (semanticOutcome.status === 'fulfilled') {
					semanticResult = semanticOutcome.value;
					if (semanticResult.fallback?.used) {
						fallback = {
							used: true,
							reason: 'SEARCH_SEMANTIC_UNAVAILABLE',
						};
						this.logger.warn({
							message:
								'Semantic search failed; using lexical fallback',
							traceId: ctx.traceId,
							error: this.safeErrorMessage(
								semanticResult.fallback.reason,
							),
						});
					}
				} else {
					this.logger.warn({
						message:
							'Semantic search failed; using lexical fallback',
						traceId: ctx.traceId,
						error: this.safeErrorMessage(semanticOutcome.reason),
					});
					fallback = {
						used: true,
						reason: 'SEARCH_SEMANTIC_UNAVAILABLE',
					};
				}

				if (!lexicalCandidates && semanticResult) {
					fallback = {
						used: true,
						reason: 'SEARCH_LEXICAL_UNAVAILABLE',
					};
				}
			}

			if (!lexicalCandidates && !semanticResult) {
				throw new SearchHttpException(
					'SEARCH_INTERNAL_ERROR',
					'Search retrievers are unavailable',
					ctx.traceId,
				);
			}

			const mergeStartedAt = Date.now();
			const merged = await this.mergeCandidates(
				ctx,
				lexicalCandidates ?? [],
				semanticResult,
			);
			timings.mergeLatencyMs = Date.now() - mergeStartedAt;

			const authorizationStartedAt = Date.now();
			const authorized = this.filterAuthorizedResults(ctx, merged);
			timings.authorizationLatencyMs =
				Date.now() - authorizationStartedAt;
			deniedResultCount = Math.max(0, merged.length - authorized.length);

			const { sorted, rerankingLatencyMs, rerankStatus } =
				await this.scoreAndSort(ctx, authorized);
			const paged = sorted.slice(ctx.offset, ctx.offset + ctx.limit);
			const responseMode = this.resolveResponseMode(
				ctx,
				Boolean(lexicalCandidates),
				Boolean(semanticResult && !semanticResult.fallback?.used),
				fallback,
			);

			const response = {
				traceId: ctx.traceId,
				query: ctx.query,
				mode: responseMode,
				results: paged,
				pagination: {
					limit: ctx.limit,
					offset: ctx.offset,
					returned: paged.length,
					hasMore: sorted.length > ctx.offset + ctx.limit,
				},
				timings: {
					requestValidationLatencyMs: ctx.requestValidationLatencyMs,
					lexicalLatencyMs: timings.lexicalLatencyMs,
					semanticLatencyMs: timings.semanticLatencyMs,
					mergeLatencyMs: timings.mergeLatencyMs,
					authorizationLatencyMs: timings.authorizationLatencyMs,
					rerankingLatencyMs,
					totalLatencyMs: Date.now() - totalStartedAt,
				},
				fallback: fallback
					? { ...fallback, rerankerStatus: rerankStatus }
					: undefined,
			};

			const auditStartedAt = Date.now();
			await this.emitSearchAuditEvent(ctx, response, deniedResultCount);
			timings.auditLatencyMs = Date.now() - auditStartedAt;

			const finalResponse: SearchResponseDto = {
				...response,
				timings: {
					...response.timings,
					auditLatencyMs: timings.auditLatencyMs,
					totalLatencyMs: Date.now() - totalStartedAt,
				},
			};

			this.logSearchCompleted(ctx, finalResponse, deniedResultCount);
			return finalResponse;
		} catch (error) {
			if (error instanceof SearchHttpException) throw error;

			this.logger.error({
				message: 'Search request failed',
				traceId: ctx.traceId,
				error: this.safeErrorMessage(error),
			});

			throw new SearchHttpException(
				'SEARCH_INTERNAL_ERROR',
				'Search request failed',
				ctx.traceId,
			);
		}
	}

	private normalizeRequest(
		request: SearchRequestDto,
		traceId: string,
		totalStartedAt: number,
	): Omit<SearchExecutionContext, 'user' | 'roles'> {
		const query = this.normalizeOptionalString(request.query);
		const filters = request.filters ?? {};
		const limit = request.pagination?.limit ?? SEARCH_DEFAULT_LIMIT;
		const offset = request.pagination?.offset ?? SEARCH_DEFAULT_OFFSET;
		const requestedMode = request.options?.mode ?? 'hybrid';

		if (
			!Number.isInteger(limit) ||
			limit < 1 ||
			limit > SEARCH_MAX_LIMIT ||
			!Number.isInteger(offset) ||
			offset < 0
		) {
			throw new SearchHttpException(
				'SEARCH_INVALID_LIMIT',
				`Search limit must be between 1 and ${SEARCH_MAX_LIMIT} and offset must be non-negative`,
				traceId,
			);
		}

		if (query && query.length < SEARCH_MIN_QUERY_LENGTH) {
			throw new SearchHttpException(
				'SEARCH_QUERY_TOO_SHORT',
				`Search query must contain at least ${SEARCH_MIN_QUERY_LENGTH} characters`,
				traceId,
			);
		}

		if (!query && !this.hasFilters(filters)) {
			throw new SearchHttpException(
				'SEARCH_EMPTY_INPUT',
				'Search requires a query or at least one filter',
				traceId,
			);
		}

		if (requestedMode === 'semantic' && !query) {
			throw new SearchHttpException(
				'SEARCH_EMPTY_INPUT',
				'Semantic search requires a query',
				traceId,
			);
		}

		if (
			filters.period !== undefined &&
			!/^[0-9]{4}-(0[1-9]|1[0-2])$/u.test(filters.period)
		) {
			throw new SearchHttpException(
				'SEARCH_INVALID_PERIOD',
				'Search period must use YYYY-MM format',
				traceId,
			);
		}

		const dateFrom = this.parseDateFilter(filters.dateFrom, traceId);
		const dateTo = this.parseDateFilter(filters.dateTo, traceId);
		if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
			throw new SearchHttpException(
				'SEARCH_INVALID_DATE_RANGE',
				'dateFrom must be before or equal to dateTo',
				traceId,
			);
		}

		return {
			traceId,
			query,
			filters,
			limit,
			offset,
			fetchLimit: Math.min(limit + offset + 1, SEARCH_MAX_LIMIT),
			requestedMode,
			includeScoreBreakdown:
				request.options?.includeScoreBreakdown !== false,
			requestValidationLatencyMs: Date.now() - totalStartedAt,
		};
	}

	private requireAuthorizedSearchUser(
		user: AuthenticatedUser | undefined,
		traceId: string,
	): { user: AuthenticatedUser; roles: readonly AccessRoleTag[] } {
		if (!user) {
			if (!SEARCH_ALLOW_ANONYMOUS()) {
				throw new SearchHttpException(
					'UNAUTHORIZED',
					'Authentication is required',
					traceId,
				);
			}

			return {
				user: {
					sub: 'anonymous-search',
					email: 'anonymous-search@indexa.local',
					displayName: 'Anonymous Search',
					roles: ['operacion'],
				},
				roles: ['operacion'],
			};
		}

		const roles = user.roles.filter((role): role is AccessRoleTag =>
			VALID_ROLE_SET.has(role),
		);

		if (roles.length === 0) {
			throw new SearchHttpException(
				'FORBIDDEN',
				'Insufficient permissions for search',
				traceId,
			);
		}

		return { user, roles };
	}

	private async runLexical(
		ctx: SearchExecutionContext,
		timings: RetrieverTimings,
	): Promise<LexicalSearchCandidate[]> {
		const startedAt = Date.now();
		try {
			const results = await lexicalSearch(this.searchPrisma(), {
				query: ctx.query,
				filters: this.toLexicalFilters(ctx.filters),
				limit: ctx.fetchLimit,
				offset: 0,
				traceId: ctx.traceId,
			});
			timings.lexicalLatencyMs = Date.now() - startedAt;
			return results;
		} catch (error) {
			timings.lexicalLatencyMs = Date.now() - startedAt;
			this.logger.warn({
				message: 'Lexical search failed',
				traceId: ctx.traceId,
				error: this.safeErrorMessage(error),
			});
			throw new SearchHttpException(
				this.mapLexicalError(error),
				'Lexical search is unavailable',
				ctx.traceId,
			);
		}
	}

	private async runSemantic(
		ctx: SearchExecutionContext,
		timings: RetrieverTimings,
	): Promise<SemanticSearchResult> {
		if (!ctx.query) {
			throw new SearchHttpException(
				'SEARCH_EMPTY_INPUT',
				'Semantic search requires a query',
				ctx.traceId,
			);
		}

		const startedAt = Date.now();
		try {
			const result = await semanticSearch(this.getSemanticDeps(), {
				query: ctx.query,
				filters: {
					clientId: ctx.filters.clientId,
					rfc: ctx.filters.rfc,
					year: ctx.filters.year,
					period: ctx.filters.period,
					documentType: ctx.filters.documentType,
					accessRoleTags: this.semanticAccessRoleTags(ctx.roles),
				},
				topK: ctx.fetchLimit,
				traceId: ctx.traceId,
				timeoutMs: SEARCH_SEMANTIC_TIMEOUT_MS,
			});
			timings.semanticLatencyMs = Date.now() - startedAt;
			return result;
		} catch (error) {
			timings.semanticLatencyMs = Date.now() - startedAt;
			this.logger.warn({
				message: 'Semantic search failed',
				traceId: ctx.traceId,
				error: this.safeErrorMessage(error),
			});
			throw new SearchHttpException(
				this.mapSemanticError(error),
				'Semantic search is unavailable',
				ctx.traceId,
			);
		}
	}

	private getSemanticDeps(): SemanticSearchDeps {
		if (!this.semanticDeps) {
			const config = loadSemanticSearchConfig();
			this.semanticDeps = {
				embeddingClient: createVertexEmbeddingClient(
					loadEmbeddingConfig(),
				),
				vectorSearchClient: createSemanticVectorSearchClient(config),
				config,
				logger: this.logger,
			};
		}
		return this.semanticDeps;
	}

	private async mergeCandidates(
		ctx: SearchExecutionContext,
		lexicalCandidates: readonly LexicalSearchCandidate[],
		semanticResult?: SemanticSearchResult,
	): Promise<CandidateAccumulator[]> {
		const byKey = new Map<string, CandidateAccumulator>();

		for (const candidate of lexicalCandidates) {
			const metadata =
				candidate.metadata as Partial<SearchResultMetadataDto>;
			const accumulator: CandidateAccumulator = {
				chunkId: candidate.chunkId,
				documentId: candidate.documentId,
				driveFileId: candidate.driveFileId,
				title: candidate.title,
				snippet: candidate.snippet,
				lexicalScore: candidate.lexicalScore,
				metadata: this.removeNullish({
					...metadata,
					documentType: metadata.documentType,
					clientId: metadata.clientId,
					rfc: metadata.rfc,
					year: metadata.year,
					period: metadata.period,
					sourcePath: metadata.sourcePath,
					mimeType: metadata.mimeType,
					pageStart: metadata.pageStart,
					pageEnd: metadata.pageEnd,
					sectionTitle: metadata.sectionTitle,
				}),
				sources: ['lexical'],
			};
			byKey.set(this.dedupeKey(accumulator), accumulator);
		}

		for (const candidate of semanticResult?.candidates ?? []) {
			const metadata =
				candidate.metadata as Partial<SearchResultMetadataDto>;
			const semanticAccumulator: CandidateAccumulator = {
				chunkId: candidate.chunkId ?? metadata.chunkId ?? undefined,
				documentId:
					candidate.documentId ?? metadata.documentId ?? undefined,
				driveFileId:
					candidate.driveFileId ?? metadata.driveFileId ?? undefined,
				vectorId: candidate.vectorId,
				title: this.titleFromPath(metadata.sourcePath),
				snippet: null,
				semanticScore: candidate.similarityScore,
				metadata: this.removeNullish({ ...metadata }),
				sources: ['semantic'],
			};
			const key = this.dedupeKey(semanticAccumulator);
			const existing = byKey.get(key);
			if (existing) {
				existing.semanticScore = candidate.similarityScore;
				existing.vectorId = existing.vectorId ?? candidate.vectorId;
				existing.sources = this.mergeSources(existing.sources, [
					'semantic',
				]);
				existing.metadata = this.removeNullish({
					...semanticAccumulator.metadata,
					...existing.metadata,
				});
			} else {
				byKey.set(key, semanticAccumulator);
			}
		}

		const merged = [...byKey.values()];
		await this.enrichCandidates(merged);
		return merged.filter((candidate) =>
			this.matchesClientFilter(ctx, candidate),
		);
	}

	private async scoreAndSort(
		ctx: SearchExecutionContext,
		candidates: readonly CandidateAccumulator[],
	): Promise<{
		sorted: SearchResultDto[];
		rerankingLatencyMs?: number;
		rerankStatus?: string;
	}> {
		// Phase 1: Compute hybrid scores using ScoringService
		const scoredCandidates = this.scoringService.scoreAndSortCandidates(
			candidates as any[],
			SEARCH_SCORE_WEIGHTS,
			{
				rfc: ctx.filters.rfc,
				client: ctx.filters.clientId ?? ctx.filters.client,
				year: ctx.filters.year,
				period: ctx.filters.period,
				documentType: ctx.filters.documentType,
			},
		);

		// Phase 2: Optional reranking on top K
		let rerankingLatencyMs: number | undefined;
		let rerankStatus: string | undefined;

		if (RERANKING_ENABLED && scoredCandidates.length > 0) {
			const rerankStartedAt = Date.now();
			try {
				// Get top K candidates for reranking
				const topK = scoredCandidates.slice(0, RERANK_TOP_K);

				// Prepare candidates for reranker (truncate snippets for safety)
				const rerankCandidates = topK.map((candidate) => ({
					id: candidate.chunkId ?? candidate.documentId ?? 'unknown',
					title: candidate.title,
					snippet: candidate.snippet
						? candidate.snippet.substring(0, 200)
						: undefined,
					metadata: {
						clientName: candidate.metadata.clientName,
						rfc: candidate.metadata.rfc,
						documentType: candidate.metadata.documentType,
					},
					baselineScore: candidate.scores.finalScore,
				}));

				// Call reranker with timeout
				const rerankResult = await this.rerankerService.rerank(
					ctx.query ?? '',
					rerankCandidates,
					ctx.traceId,
					RERANK_TIMEOUT_MS,
				);

				rerankStatus = rerankResult.status;
				rerankingLatencyMs = Date.now() - rerankStartedAt;

				// If reranking succeeded, update scores
				if (
					rerankResult.status === 'SUCCESS' &&
					rerankResult.results.length > 0
				) {
					const rerankMap = new Map(
						rerankResult.results.map((r) => [r.id, r]),
					);

					for (let i = 0; i < topK.length; i++) {
						const candidate = topK[i];
						const candidateId =
							candidate.chunkId ??
							candidate.documentId ??
							'unknown';
						const rerankRes = rerankMap.get(candidateId);

						if (rerankRes) {
							const updated =
								this.scoringService.applyRerankBlend(
									candidate,
									rerankRes.rerankScore,
									RERANK_BLEND_WEIGHTS.reranker,
									RERANK_BLEND_WEIGHTS.baseline,
								);
							Object.assign(candidate, updated);
						}
					}

					// Re-sort all candidates (reranked + non-reranked)
					scoredCandidates.sort(
						(a, b) => b.scores.finalScore - a.scores.finalScore,
					);
				} else {
					// Fallback: maintain baseline order
					this.logger.warn(
						`[${ctx.traceId}] Reranking fallback: ${rerankStatus}`,
					);
				}
			} catch (error) {
				rerankingLatencyMs = Date.now() - rerankStartedAt;
				rerankStatus = 'ERROR';
				this.logger.error(
					`[${ctx.traceId}] Reranking error: ${this.safeErrorMessage(error)}`,
				);
			}
		} else if (!RERANKING_ENABLED) {
			rerankStatus = 'NOT_ENABLED';
		}

		// Phase 3: Convert scored candidates to result DTOs
		const results = scoredCandidates.map((candidate) => ({
			chunkId: candidate.chunkId,
			documentId: candidate.documentId,
			driveFileId: candidate.driveFileId,
			title: candidate.title ?? 'Untitled document',
			snippet: candidate.snippet,
			score: candidate.scores.finalScore,
			scoreBreakdown: ctx.includeScoreBreakdown
				? {
						lexicalScore: candidate.scores.lexicalScore,
						lexicalScoreNorm: candidate.scores.lexicalScoreNorm,
						semanticScore: candidate.scores.semanticScore,
						semanticScoreNorm: candidate.scores.semanticScoreNorm,
						metadataScore: candidate.scores.metadataScore,
						recencyScore: candidate.scores.recencyScore,
						rrfScore: candidate.scores.rrfScore,
						rerankScore: candidate.scores.rerankScore,
						finalScore: candidate.scores.finalScore,
						sources: candidate.sources,
					}
				: undefined,
			metadata: this.publicMetadata(candidate.metadata),
			driveUrl: candidate.driveUrl ?? null,
			traceId: ctx.traceId,
		}));

		return { sorted: results, rerankingLatencyMs, rerankStatus };
	}

	private async enrichCandidates(
		candidates: CandidateAccumulator[],
	): Promise<void> {
		const chunkIds = candidates
			.map((candidate) => candidate.chunkId)
			.filter((chunkId): chunkId is string => Boolean(chunkId));

		if (chunkIds.length === 0) return;

		try {
			const prisma = this.searchPrisma();
			const rows = await prisma.semanticChunk.findMany({
				where: { chunkId: { in: chunkIds }, status: 'active' },
				select: {
					chunkId: true,
					documentId: true,
					text: true,
					pageStart: true,
					pageEnd: true,
					heading: true,
					document: {
						select: {
							sensitivity: true,
							sourceFile: {
								select: {
									driveFileId: true,
									sharedDriveId: true,
									folderId: true,
									name: true,
									path: true,
									mimeType: true,
									webViewLink: true,
								},
							},
							client: {
								select: {
									clientId: true,
									legalName: true,
									shortName: true,
									rfc: true,
								},
							},
							fiscalPeriod: {
								select: { fiscalYear: true, fiscalMonth: true },
							},
							documentCategory: {
								select: {
									code: true,
									domain: true,
									defaultSensitivity: true,
								},
							},
						},
					},
				},
			});

			const byChunkId = new Map<string, EnrichmentRecord>();
			for (const row of rows) {
				byChunkId.set(row.chunkId, {
					chunkId: row.chunkId,
					documentId: row.documentId,
					driveFileId: row.document.sourceFile.driveFileId,
					title: row.document.sourceFile.name,
					snippet: this.truncateSnippet(row.text),
					driveUrl: row.document.sourceFile.webViewLink,
					metadata: this.removeNullish({
						documentType: row.document.documentCategory?.code,
						businessDomain: row.document.documentCategory?.domain,
						sensitivityClassification:
							row.document.sensitivity ??
							row.document.documentCategory?.defaultSensitivity,
						clientId: row.document.client?.clientId,
						clientName:
							row.document.client?.shortName ??
							row.document.client?.legalName,
						rfc: row.document.client?.rfc,
						year: row.document.fiscalPeriod?.fiscalYear,
						period: this.formatPeriod(
							row.document.fiscalPeriod?.fiscalYear,
							row.document.fiscalPeriod?.fiscalMonth,
						),
						sourceDriveId: row.document.sourceFile.sharedDriveId,
						folderId: row.document.sourceFile.folderId,
						sourcePath: row.document.sourceFile.path,
						mimeType: row.document.sourceFile.mimeType,
						pageStart: row.pageStart,
						pageEnd: row.pageEnd,
						sectionTitle: row.heading,
					}),
				});
			}

			for (const candidate of candidates) {
				if (!candidate.chunkId) continue;
				const enrichment = byChunkId.get(candidate.chunkId);
				if (!enrichment) continue;
				candidate.documentId =
					candidate.documentId ?? enrichment.documentId;
				candidate.driveFileId =
					candidate.driveFileId ??
					enrichment.driveFileId ??
					undefined;
				candidate.title =
					candidate.title ?? enrichment.title ?? undefined;
				candidate.snippet =
					candidate.snippet ?? enrichment.snippet ?? null;
				candidate.driveUrl =
					candidate.driveUrl ?? enrichment.driveUrl ?? undefined;
				candidate.metadata = this.removeNullish({
					...enrichment.metadata,
					...candidate.metadata,
				});
			}
		} catch (error) {
			this.logger.warn({
				message: 'Search metadata enrichment failed',
				error: this.safeErrorMessage(error),
			});
		}
	}

	private filterAuthorizedResults(
		ctx: SearchExecutionContext,
		candidates: readonly CandidateAccumulator[],
	): CandidateAccumulator[] {
		if (this.hasPrivilegedRole(ctx.roles)) {
			this.logger.log({
				message: 'Privileged role bypassed search result authorization',
				traceId: ctx.traceId,
				roles: ctx.roles,
				candidateCount: candidates.length,
			});

			return [...candidates];
		}

		return candidates.filter((candidate) => {
			const document = this.toDocumentAccessQuery(candidate.metadata);

			const allowed = this.documentAccessPolicy.canRead(
				ctx.roles,
				document,
			);

			if (!allowed) {
				this.logger.warn({
					message: 'Search result denied by document access policy',
					traceId: ctx.traceId,
					chunkId: candidate.chunkId,
					documentId: candidate.documentId,
					roles: ctx.roles,
					document,
				});
			}

			return allowed;
		});
	}

	private hasPrivilegedRole(roles: readonly AccessRoleTag[]): boolean {
		return roles.includes('superadmin') || roles.includes('direccion');
	}

	private toDocumentAccessQuery(metadata: Partial<SearchResultMetadataDto>): {
		businessDomain: BusinessDomain;
		sensitivityClassification: SensitivityClassification;
		documentType?: string;
	} {
		const businessDomain = this.resolveBusinessDomain(
			metadata.businessDomain,
		);
		const sensitivityClassification = this.resolveSensitivityClassification(
			metadata.sensitivityClassification ??
				metadata.classification ??
				metadata.sensitivityLevel ??
				metadata.sensitivity,
		);

		return {
			businessDomain: businessDomain ?? 'general',
			sensitivityClassification:
				sensitivityClassification ?? 'admin_only',
			documentType: metadata.documentType ?? undefined,
		};
	}

	private semanticAccessRoleTags(
		roles: readonly AccessRoleTag[],
	): readonly string[] | undefined {
		if (roles.some((role) => PRIVILEGED_ROLES.has(role))) return undefined;
		return roles;
	}

	private async emitSearchAuditEvent(
		ctx: SearchExecutionContext,
		response: SearchResponseDto,
		deniedResultCount: number,
	): Promise<void> {
		const prisma = this.searchPrisma();
		if (!prisma?.auditEvent?.create) return;

		try {
			const tenantId = await this.resolveTenantId(prisma);
			if (!tenantId) {
				this.logger.warn({
					message: 'Search audit event skipped; tenant unavailable',
					traceId: ctx.traceId,
				});
				return;
			}

			await prisma.auditEvent.create({
				data: {
					tenantId,
					actorType: 'user',
					actorRef: ctx.user.email ?? ctx.user.sub,
					action: 'execute',
					resourceType: 'search_query',
					correlationId: this.uuidOrUndefined(ctx.traceId),
					metadataJson: this.auditPayload(
						ctx,
						response,
						deniedResultCount,
					),
				},
			});
		} catch (error) {
			this.logger.warn({
				message: 'Search audit event failed',
				traceId: ctx.traceId,
				error: this.safeErrorMessage(error),
			});
		}
	}

	private auditPayload(
		ctx: SearchExecutionContext,
		response: SearchResponseDto,
		deniedResultCount: number,
	): Record<string, unknown> {
		return {
			eventType: 'search.query.executed',
			traceId: ctx.traceId,
			userId: ctx.user.sub,
			subject: ctx.user.email,
			roles: ctx.roles,
			queryRedacted: this.redactQuery(ctx.query),
			queryHash: this.hashQuery(ctx.query),
			filters: this.safeFilters(ctx.filters),
			mode: response.mode,
			resultCount: response.results.length,
			deniedResultCount,
			latencyMs: response.timings.totalLatencyMs,
			timestamp: new Date().toISOString(),
		};
	}

	private async resolveTenantId(
		prisma: SearchPrismaClient,
	): Promise<string | undefined> {
		const configured =
			process.env.INDEXA_TENANT_ID ?? process.env.TENANT_ID ?? undefined;
		if (configured) return configured;
		if (!prisma?.tenant?.findFirst) return undefined;
		const tenant = await prisma.tenant.findFirst({
			select: { tenantId: true },
			orderBy: { createdAt: 'asc' },
		});
		return tenant?.tenantId;
	}

	private searchPrisma(): SearchPrismaClient {
		return (this.prisma as unknown as { client: SearchPrismaClient })
			.client;
	}

	private toLexicalFilters(filters: SearchFiltersDto): LexicalSearchFilters {
		return {
			clientId: filters.clientId ?? filters.client,
			rfc: filters.rfc,
			year: filters.year,
			period: filters.period,
			documentType: filters.documentType,
			sourceDriveId: filters.sourceDriveId,
			folderId: filters.folderId,
			sourcePath: filters.sourcePath,
			mimeType: filters.mimeType,
			dateFrom: filters.dateFrom,
			dateTo: filters.dateTo,
		};
	}

	private hasFilters(filters: SearchFiltersDto): boolean {
		return Object.values(filters).some((value) => {
			if (typeof value === 'string') return value.trim().length > 0;
			return value !== undefined && value !== null;
		});
	}

	private parseDateFilter(
		value: string | undefined,
		traceId: string,
	): Date | null {
		if (!value) return null;
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) {
			throw new SearchHttpException(
				'SEARCH_INVALID_DATE_RANGE',
				'Search date filters must be valid ISO date strings',
				traceId,
			);
		}
		return date;
	}

	private dedupeKey(candidate: CandidateAccumulator): string {
		if (candidate.chunkId) return `chunk:${candidate.chunkId}`;
		if (candidate.documentId) {
			const pageStart = candidate.metadata.pageStart ?? 'unknown';
			const pageEnd = candidate.metadata.pageEnd ?? 'unknown';
			return `document-page:${candidate.documentId}:${pageStart}:${pageEnd}`;
		}
		if (candidate.vectorId) return `vector:${candidate.vectorId}`;
		return `unknown:${candidate.title ?? 'untitled'}:${candidate.snippet ?? ''}`;
	}

	private mergeSources(
		left: readonly SearchResultSource[],
		right: readonly SearchResultSource[],
	): SearchResultSource[] {
		return [...new Set([...left, ...right])];
	}

	private matchesClientFilter(
		ctx: SearchExecutionContext,
		candidate: CandidateAccumulator,
	): boolean {
		const client = ctx.filters.clientId ?? ctx.filters.client;
		if (!client) return true;
		return (
			this.equalsNormalized(candidate.metadata.clientId, client) ||
			this.equalsNormalized(candidate.metadata.clientName, client)
		);
	}

	private resolveResponseMode(
		ctx: SearchExecutionContext,
		hasLexical: boolean,
		hasSemantic: boolean,
		fallback?: { used: boolean; reason?: string },
	): SearchResponseMode {
		if (fallback?.reason === 'SEARCH_SEMANTIC_UNAVAILABLE' && hasLexical) {
			return 'lexical_fallback';
		}
		if (ctx.requestedMode === 'hybrid' && !ctx.query) return 'lexical';
		if (ctx.requestedMode === 'hybrid' && hasLexical && hasSemantic) {
			return 'hybrid';
		}
		if (hasSemantic && !hasLexical) return 'semantic';
		return 'lexical';
	}

	private logSearchCompleted(
		ctx: SearchExecutionContext,
		response: SearchResponseDto,
		deniedResultCount: number,
	): void {
		this.logger.log({
			message: 'Search request completed',
			traceId: ctx.traceId,
			requestedMode: ctx.requestedMode,
			mode: response.mode,
			roles: ctx.roles,
			filterKeys: Object.keys(ctx.filters).filter(
				(key) =>
					ctx.filters[key as keyof SearchFiltersDto] !== undefined,
			),
			resultCount: response.results.length,
			deniedResultCount,
			fallback: response.fallback,
			timings: response.timings,
		});
	}

	private mapLexicalError(error: unknown): SearchErrorCode {
		if (error instanceof SearchHttpException) return error.code;
		if (
			error instanceof Error &&
			error.message.includes('LEXICAL_SEARCH')
		) {
			if (error.message.includes('EMPTY_INPUT'))
				return 'SEARCH_EMPTY_INPUT';
			if (error.message.includes('QUERY_TOO_SHORT')) {
				return 'SEARCH_QUERY_TOO_SHORT';
			}
			if (error.message.includes('INVALID_LIMIT'))
				return 'SEARCH_INVALID_LIMIT';
			if (error.message.includes('INVALID_PERIOD'))
				return 'SEARCH_INVALID_PERIOD';
			if (error.message.includes('INVALID_DATE_RANGE')) {
				return 'SEARCH_INVALID_DATE_RANGE';
			}
		}
		return 'SEARCH_LEXICAL_UNAVAILABLE';
	}

	private mapSemanticError(error: unknown): SearchErrorCode {
		if (error instanceof SearchHttpException) return error.code;
		if (
			error instanceof Error &&
			error.message.includes('SEMANTIC_SEARCH')
		) {
			if (error.message.includes('EMPTY_QUERY'))
				return 'SEARCH_EMPTY_INPUT';
			if (error.message.includes('QUERY_TOO_SHORT')) {
				return 'SEARCH_QUERY_TOO_SHORT';
			}
		}
		return 'SEARCH_SEMANTIC_UNAVAILABLE';
	}

	private safeErrorMessage(error: unknown): string {
		return error instanceof Error ? error.message : String(error);
	}

	private normalizeOptionalString(
		value: string | undefined,
	): string | undefined {
		const normalized = value?.trim();
		return normalized && normalized.length > 0 ? normalized : undefined;
	}

	private resolveBusinessDomain(
		value: string | null | undefined,
	): BusinessDomain | undefined {
		const normalized = value?.trim().toLowerCase();
		return normalized && BUSINESS_DOMAIN_SET.has(normalized)
			? (normalized as BusinessDomain)
			: undefined;
	}

	private resolveSensitivityClassification(
		value: string | null | undefined,
	): SensitivityClassification | undefined {
		const normalized = value?.trim().toLowerCase();
		return normalized && SENSITIVITY_CLASSIFICATION_SET.has(normalized)
			? (normalized as SensitivityClassification)
			: undefined;
	}

	private equalsNormalized(
		left: string | null | undefined,
		right: string | null | undefined,
	): boolean {
		if (!left || !right) return false;
		return left.trim().toLowerCase() === right.trim().toLowerCase();
	}

	private roundScore(score: number): number {
		return Math.max(0, Math.min(1, Number(score.toFixed(6))));
	}

	private titleFromPath(path: string | null | undefined): string | undefined {
		if (!path) return undefined;
		return path.split('/').filter(Boolean).at(-1);
	}

	private truncateSnippet(
		value: string | null | undefined,
	): string | undefined {
		const normalized = value?.replace(/\s+/gu, ' ').trim();
		if (!normalized) return undefined;
		return normalized.slice(0, SEARCH_SNIPPET_MAX_LENGTH);
	}

	private formatPeriod(
		year: number | null | undefined,
		month: number | null | undefined,
	): string | null {
		if (!year || !month) return null;
		return `${year}-${String(month).padStart(2, '0')}`;
	}

	private removeNullish<T extends Record<string, unknown>>(
		metadata: T,
	): Partial<T> {
		return Object.fromEntries(
			Object.entries(metadata).filter(
				([, value]) => value !== null && value !== undefined,
			),
		) as Partial<T>;
	}

	private publicMetadata(
		metadata: Partial<SearchResultMetadataDto>,
	): Partial<SearchResultMetadataDto> {
		return this.removeNullish({
			documentType: metadata.documentType,
			businessDomain: metadata.businessDomain,
			sensitivityClassification: metadata.sensitivityClassification,
			accessPolicyVersion: metadata.accessPolicyVersion,
			clientId: metadata.clientId,
			clientName: metadata.clientName,
			rfc: metadata.rfc,
			year: metadata.year,
			period: metadata.period,
			sourceDriveId: metadata.sourceDriveId,
			folderId: metadata.folderId,
			sourcePath: metadata.sourcePath,
			mimeType: metadata.mimeType,
			pageStart: metadata.pageStart,
			pageEnd: metadata.pageEnd,
			sectionTitle: metadata.sectionTitle,
		});
	}

	private safeFilters(filters: SearchFiltersDto): Record<string, unknown> {
		return this.removeNullish({
			clientId: filters.clientId,
			rfc: filters.rfc,
			year: filters.year,
			period: filters.period,
			documentType: filters.documentType,
			sourceDriveId: filters.sourceDriveId,
			folderId: filters.folderId,
			sourcePath: filters.sourcePath,
			mimeType: filters.mimeType,
			dateFrom: filters.dateFrom,
			dateTo: filters.dateTo,
		});
	}

	private redactQuery(query: string | undefined): string | undefined {
		if (!query) return undefined;
		return query.replace(/\s+/gu, ' ').trim().slice(0, 64);
	}

	private hashQuery(query: string | undefined): string | undefined {
		if (!query) return undefined;
		return createHash('sha256')
			.update(query.replace(/\s+/gu, ' ').trim().toLowerCase())
			.digest('hex');
	}

	private uuidOrUndefined(value: string | undefined): string | undefined {
		return value && UUID_PATTERN.test(value) ? value : undefined;
	}
}
