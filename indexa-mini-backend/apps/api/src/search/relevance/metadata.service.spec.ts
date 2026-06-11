import { Test, TestingModule } from '@nestjs/testing';
import { MetadataService } from '../metadata.service';
import { SearchFilterContext } from '../relevance.types';

describe('MetadataService', () => {
	let service: MetadataService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [MetadataService],
		}).compile();

		service = module.get<MetadataService>(MetadataService);
	});

	describe('computeMetadataScore', () => {
		it('should return 0 if no metadata provided', () => {
			const score = service.computeMetadataScore(undefined, {
				rfc: '123',
			});
			expect(score).toBe(0);
		});

		it('should return 0 if no filters provided', () => {
			const score = service.computeMetadataScore(
				{ rfc: '123' },
				undefined,
			);
			expect(score).toBe(0);
		});

		it('should not penalize when no filters are requested', () => {
			const score = service.computeMetadataScore(
				{ rfc: '123', client: 'Acme' },
				{},
			);
			expect(score).toBe(0);
		});

		it('should match exact RFC', () => {
			const metadata = { rfc: 'RFC123456789' };
			const filters: SearchFilterContext = { rfc: 'RFC123456789' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should match RFC case-insensitively', () => {
			const metadata = { rfc: 'RFC123456789' };
			const filters: SearchFilterContext = { rfc: 'rfc123456789' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should match client/razón social', () => {
			const metadata = { client: 'Acme Corp' };
			const filters: SearchFilterContext = { client: 'Acme Corp' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should match year', () => {
			const metadata = { year: 2024 };
			const filters: SearchFilterContext = { year: 2024 };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should not match different year', () => {
			const metadata = { year: 2023 };
			const filters: SearchFilterContext = { year: 2024 };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(0);
		});

		it('should match period', () => {
			const metadata = { period: 'Q1' };
			const filters: SearchFilterContext = { period: 'Q1' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should match documentType', () => {
			const metadata = { documentType: 'INVOICE' };
			const filters: SearchFilterContext = { documentType: 'INVOICE' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should handle partial matches', () => {
			const metadata = { rfc: 'RFC123', year: 2024 };
			const filters: SearchFilterContext = { rfc: 'RFC123', year: 2025 };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(0.5); // 1 match out of 2 filters
		});

		it('should handle multiple signal matches', () => {
			const metadata = {
				rfc: 'RFC123',
				client: 'Acme',
				year: 2024,
				period: 'Q1',
			};
			const filters: SearchFilterContext = {
				rfc: 'RFC123',
				client: 'Acme',
				year: 2024,
				period: 'Q1',
			};
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1);
		});

		it('should not match if candidate metadata missing', () => {
			const metadata = { rfc: undefined };
			const filters: SearchFilterContext = { rfc: 'RFC123' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(0);
		});

		it('should not match null or empty filter values', () => {
			const metadata = { rfc: 'RFC123', client: 'Acme' };
			const filters: SearchFilterContext = { rfc: 'RFC123', client: '' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1); // Only rfc is considered (client is empty)
		});

		it('should ignore signals not in filter context', () => {
			const metadata = {
				rfc: 'RFC123',
				businessDomain: 'REVENUE',
				unknownSignal: 'value',
			};
			const filters: SearchFilterContext = { rfc: 'RFC123' };
			const score = service.computeMetadataScore(metadata, filters);
			expect(score).toBe(1); // Only rfc is evaluated
		});

		it('should respect custom signals list', () => {
			const metadata = { rfc: 'RFC123', year: 2024 };
			const filters: SearchFilterContext = { rfc: 'RFC123', year: 2024 };
			const signals = ['rfc'] as const; // Only evaluate rfc
			const score = service.computeMetadataScore(
				metadata,
				filters,
				signals,
			);
			expect(score).toBe(1);
		});
	});
});
