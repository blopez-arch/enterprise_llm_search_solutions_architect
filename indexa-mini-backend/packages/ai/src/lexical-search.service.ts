import type {
	LexicalSearchCandidate,
	LexicalSearchInput,
	LexicalSearchPrismaClient,
} from './lexical-search.types.js';
import { executeLexicalSearch } from './lexical-search.repository.js';

export async function lexicalSearch(
	prisma: LexicalSearchPrismaClient,
	input: LexicalSearchInput,
): Promise<LexicalSearchCandidate[]> {
	return executeLexicalSearch(prisma, input);
}
