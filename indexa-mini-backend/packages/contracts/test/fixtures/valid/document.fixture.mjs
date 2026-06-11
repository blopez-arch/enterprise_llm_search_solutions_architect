/**
 * Valid document contract fixtures.
 * Covers: discovered document, skipped-unsupported-type document.
 */

/** A document freshly discovered from Google Drive. */
export const validDocumentDiscovered = {
	id: 'doc_01HXYZ1234567890ABCDEF',
	source: {
		driveFileId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms',
		webViewLink: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms/view',
		mimeType: 'application/pdf',
		drivePath: '/Clientes/Acme Corp/Fiscal 2025/Facturas',
		fileName: 'FACTURA-001-2025.pdf',
		sizeBytes: 245_760,
		checksum: 'a3f2b8c4d5e6f7a8b9c0d1e2f3a4b5c6',
		checksumAlgorithm: 'md5',
		driveModifiedTime: '2025-11-15T08:30:00.000Z',
	},
	processingStatus: 'DISCOVERED',
	metadata: {
		category: 'factura',
		fiscalPeriod: {
			year: 2025,
			month: 11,
			quarter: 4,
			periodLabel: 'Noviembre 2025',
		},
		client: {
			rfc: 'ACM950101XY1',
			razonSocial: 'Acme Corporation S.A. de C.V.',
			nombreComercial: 'Acme Corp',
		},
		areaResponsable: 'contabilidad_fiscal',
		carpeta: '/Clientes/Acme Corp/Fiscal 2025/Facturas',
		mimeType: 'application/pdf',
		tags: ['factura', 'cfdi', '2025'],
	},
	accessPolicy: {
		accessRoleTags: ['contabilidad_fiscal', 'direccion'],
		grants: [
			{ role: 'contabilidad_fiscal', level: 'full' },
			{ role: 'direccion', level: 'full' },
			{ role: 'operacion', level: 'metadata_only' },
		],
		isPublicInternal: false,
	},
	chunkCount: 0,
	versions: [],
	currentVersion: 1,
	createdAt: '2025-11-15T09:00:00.000Z',
	updatedAt: '2025-11-15T09:00:00.000Z',
};

/** A document skipped because its MIME type is unsupported (e.g., .exe). */
export const validDocumentSkipped = {
	id: 'doc_02HXYZ9876543210FEDCBA',
	source: {
		driveFileId: '2CyiNWt1YSB6oGNeKwCeAZkhoDPVrqumct85PhWF3vqnt',
		webViewLink: 'https://drive.google.com/file/d/2CyiNWt1YSB6oGNeKwCeAZkhoDPVrqumct85PhWF3vqnt/view',
		mimeType: 'application/x-msdownload',
		drivePath: '/Clientes/Beta Inc/Misc',
		fileName: 'setup.exe',
		sizeBytes: 1_048_576,
		checksum: 'ff00aa11bb22cc33dd44ee55ff66aa77',
		checksumAlgorithm: 'md5',
		driveModifiedTime: '2025-10-01T14:00:00.000Z',
	},
	processingStatus: 'SKIPPED_UNSUPPORTED_TYPE',
	metadata: {
		category: 'otro',
		mimeType: 'application/x-msdownload',
	},
	accessPolicy: {
		accessRoleTags: ['it_ops'],
		isPublicInternal: false,
	},
	chunkCount: 0,
	versions: [],
	currentVersion: 0,
	processingNotes: 'Unsupported MIME type: application/x-msdownload',
	createdAt: '2025-10-01T14:05:00.000Z',
	updatedAt: '2025-10-01T14:05:00.000Z',
};

/** A fully indexed document with version history. */
export const validDocumentIndexed = {
	id: 'doc_03INDEXED00000000000',
	source: {
		driveFileId: '3DziOXu2ZTC7pH0fLxDfB0liPEQWsrvndu96QiXG4wrOU',
		webViewLink: 'https://drive.google.com/file/d/3DziOXu2ZTC7pH0fLxDfB0liPEQWsrvndu96QiXG4wrOU/view',
		mimeType: 'application/pdf',
		drivePath: '/Clientes/Gamma SA/Fiscal 2025/Declaraciones',
		fileName: 'DECLARACION-ANUAL-2024.pdf',
		sizeBytes: 512_000,
		checksum: 'b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9',
		checksumAlgorithm: 'sha256',
		driveModifiedTime: '2025-03-15T10:00:00.000Z',
	},
	processingStatus: 'INDEXED',
	metadata: {
		category: 'declaracion_fiscal',
		fiscalPeriod: { year: 2024, periodLabel: 'Anual 2024' },
		client: {
			rfc: 'GAM890415XZ2',
			razonSocial: 'Gamma S.A. de C.V.',
		},
		areaResponsable: 'contabilidad_fiscal',
		carpeta: '/Clientes/Gamma SA/Fiscal 2025/Declaraciones',
		mimeType: 'application/pdf',
		tags: ['declaracion', 'anual', '2024'],
	},
	accessPolicy: {
		accessRoleTags: ['contabilidad_fiscal', 'direccion', 'legal_compliance'],
		isPublicInternal: false,
	},
	chunkCount: 12,
	versions: [
		{
			version: 1,
			checksum: 'b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9',
			processedAt: '2025-03-15T11:00:00.000Z',
			status: 'INDEXED',
		},
	],
	currentVersion: 1,
	lastIndexedAt: '2025-03-15T11:30:00.000Z',
	createdAt: '2025-03-15T10:05:00.000Z',
	updatedAt: '2025-03-15T11:30:00.000Z',
};
