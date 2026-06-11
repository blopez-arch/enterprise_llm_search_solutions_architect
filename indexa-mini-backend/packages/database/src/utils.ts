export function parseDatabaseUrl(rawUrl: string | undefined) {
	if (!rawUrl) {
		throw new Error(
			'DATABASE_URL is required and must follow: postgresql://user:password@host:port/database',
		);
	}

	let parsed: URL;

	try {
		parsed = new URL(rawUrl);
	} catch {
		throw new Error(
			'DATABASE_URL must be a valid URL: postgresql://user:password@host:port/database',
		);
	}

	if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
		throw new Error(
			'DATABASE_URL protocol must be postgresql:// or postgres://',
		);
	}

	if (!parsed.username || !parsed.password || !parsed.hostname) {
		throw new Error('DATABASE_URL must include user, password and host');
	}

	if (!parsed.pathname || parsed.pathname === '/') {
		throw new Error('DATABASE_URL must include database name');
	}

	if (!parsed.port) {
		parsed.port = '5432';
	}

	return parsed.toString();
}
