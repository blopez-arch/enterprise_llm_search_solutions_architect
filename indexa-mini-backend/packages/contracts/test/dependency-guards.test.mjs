import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');
const srcDir = resolve(pkgRoot, 'src');

const PROHIBITED_PACKAGES = [
	'@nestjs/',
	'react',
	'react-dom',
	'@prisma/',
	'prisma',
	'@google-cloud/',
	'@google/generative-ai',
	'@langchain/',
	'express',
	'fastify',
	'@hapi/',
	'next',
	'nuxt',
	'angular',
];

const PROHIBITED_IMPORT_PATTERNS = PROHIBITED_PACKAGES.map(pkg => ({
	pkg,
	patterns: [
		new RegExp(`from\\s+['"]${pkg.replace('/', '\\/')}`, 'g'),
		new RegExp(`require\\s*\\(\\s*['"]${pkg.replace('/', '\\/')}`, 'g'),
		new RegExp(`import\\s*\\(\\s*['"]${pkg.replace('/', '\\/')}`, 'g'),
	],
}));

describe('Dependency guard tests', () => {
	it('package.json has no prohibited dependencies', () => {
		const pkgJson = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf-8'));
		const allDeps = {
			...pkgJson.dependencies,
			...pkgJson.devDependencies,
			...pkgJson.peerDependencies,
		};

		for (const dep of Object.keys(allDeps || {})) {
			for (const prefix of PROHIBITED_PACKAGES) {
				assert.ok(
					!dep.startsWith(prefix),
					`Prohibited dependency found: ${dep} (matches ${prefix})`,
				);
			}
		}
	});

	it('package.json has no runtime dependencies (should be type-only)', () => {
		const pkgJson = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf-8'));
		const deps = pkgJson.dependencies || {};
		const depCount = Object.keys(deps).length;
		assert.equal(depCount, 0,
			`@indexa/contracts should have 0 runtime dependencies, found ${depCount}: ${Object.keys(deps).join(', ')}`);
	});

	it('source files do not import prohibited packages', () => {
		const srcFiles = readdirSync(srcDir).filter(f => f.endsWith('.ts'));
		const violations = [];

		for (const file of srcFiles) {
			const content = readFileSync(resolve(srcDir, file), 'utf-8');
			for (const { pkg, patterns } of PROHIBITED_IMPORT_PATTERNS) {
				for (const pattern of patterns) {
					if (pattern.test(content)) {
						violations.push(`${file} imports prohibited package: ${pkg}`);
					}
					pattern.lastIndex = 0;
				}
			}
		}

		assert.equal(violations.length, 0,
			`Source files contain prohibited imports:\n${violations.join('\n')}`);
	});

	it('source files only import from relative paths or node builtins', () => {
		const srcFiles = readdirSync(srcDir).filter(f => f.endsWith('.ts'));
		const violations = [];
		const allowedPrefixes = ['./', '../', 'node:'];

		for (const file of srcFiles) {
			const content = readFileSync(resolve(srcDir, file), 'utf-8');
			const importMatches = content.matchAll(/from\s+['"]([^'"]+)['"]/g);
			for (const match of importMatches) {
				const importPath = match[1];
				const isAllowed = allowedPrefixes.some(p => importPath.startsWith(p));
				if (!isAllowed) {
					violations.push(`${file}: external import "${importPath}"`);
				}
			}
		}

		assert.equal(violations.length, 0,
			`Source files import external packages (contracts must be self-contained):\n${violations.join('\n')}`);
	});

	it('dist/index.js does not require prohibited packages', () => {
		const indexJs = readFileSync(resolve(pkgRoot, 'dist/index.js'), 'utf-8');
		for (const pkg of PROHIBITED_PACKAGES) {
			assert.ok(
				!indexJs.includes(`require("${pkg}`),
				`dist/index.js must not require ${pkg}`,
			);
		}
	});

	it('tsconfig.json does not reference external project paths', () => {
		const tsconfig = JSON.parse(readFileSync(resolve(pkgRoot, 'tsconfig.json'), 'utf-8'));
		const refs = tsconfig.references || [];
		assert.equal(refs.length, 0,
			`tsconfig.json should not have project references (pure package): found ${refs.length}`);
	});

	it('package exports only dist/ files', () => {
		const pkgJson = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf-8'));
		const exports = pkgJson.exports || {};
		for (const [key, value] of Object.entries(exports)) {
			const paths = typeof value === 'string' ? [value] : Object.values(value);
			for (const p of paths) {
				assert.ok(p.startsWith('./dist/'),
					`Export "${key}" points outside dist/: ${p}`);
			}
		}
	});
});
