/**
 * Invalid document contract fixtures.
 * Each fixture documents which field is invalid and why.
 */

/** Missing driveFileId in source. */
export const invalidDocumentNoSourceId = {
	payload: {
		id: 'doc_INVALID_NO_SOURCE_ID',
		source: {
			// driveFileId is missing
			webViewLink: 'https://drive.google.com/file/d/xxx/view',
			mimeType: 'application/pdf',
			drivePath: '/some/path',
			fileName: 'test.pdf',
			sizeBytes: 1024,
			checksum: 'abc123',
			checksumAlgorithm: 'md5',
			driveModifiedTime: '2025-01-01T00:00:00.000Z',
		},
		processingStatus: 'DISCOVERED',
		metadata: { category: 'factura' },
		accessPolicy: { accessRoleTags: ['direccion'], isPublicInternal: false },
		chunkCount: 0,
		versions: [],
		currentVersion: 1,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'source.driveFileId is required',
	missingField: 'source.driveFileId',
};

/** Invalid processing status value. */
export const invalidDocumentBadStatus = {
	payload: {
		id: 'doc_INVALID_BAD_STATUS',
		source: {
			driveFileId: 'validId123',
			webViewLink: 'https://drive.google.com/file/d/validId123/view',
			mimeType: 'application/pdf',
			drivePath: '/path',
			fileName: 'file.pdf',
			sizeBytes: 100,
			checksum: 'hash',
			checksumAlgorithm: 'md5',
			driveModifiedTime: '2025-01-01T00:00:00.000Z',
		},
		processingStatus: 'INVALID_STATUS_XYZ',
		metadata: { category: 'factura' },
		accessPolicy: { accessRoleTags: ['direccion'], isPublicInternal: false },
		chunkCount: 0,
		versions: [],
		currentVersion: 1,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'processingStatus must be a valid DocumentProcessingStatus',
	invalidField: 'processingStatus',
};

/** Missing id field entirely. */
export const invalidDocumentNoId = {
	payload: {
		source: {
			driveFileId: 'validId456',
			webViewLink: 'https://drive.google.com/file/d/validId456/view',
			mimeType: 'application/pdf',
			drivePath: '/path',
			fileName: 'file.pdf',
			sizeBytes: 200,
			checksum: 'hash2',
			checksumAlgorithm: 'sha256',
			driveModifiedTime: '2025-01-01T00:00:00.000Z',
		},
		processingStatus: 'DISCOVERED',
		metadata: { category: 'factura' },
		accessPolicy: { accessRoleTags: ['direccion'], isPublicInternal: false },
		chunkCount: 0,
		versions: [],
		currentVersion: 1,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'id is required',
	missingField: 'id',
};

/** Invalid checksumAlgorithm value. */
export const invalidDocumentBadChecksum = {
	payload: {
		id: 'doc_INVALID_BAD_CHECKSUM',
		source: {
			driveFileId: 'validId789',
			webViewLink: 'https://drive.google.com/file/d/validId789/view',
			mimeType: 'application/pdf',
			drivePath: '/path',
			fileName: 'file.pdf',
			sizeBytes: 300,
			checksum: 'hash3',
			checksumAlgorithm: 'crc32',
			driveModifiedTime: '2025-01-01T00:00:00.000Z',
		},
		processingStatus: 'DISCOVERED',
		metadata: { category: 'factura' },
		accessPolicy: { accessRoleTags: ['direccion'], isPublicInternal: false },
		chunkCount: 0,
		versions: [],
		currentVersion: 1,
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z',
	},
	expectedError: 'source.checksumAlgorithm must be "md5" or "sha256"',
	invalidField: 'source.checksumAlgorithm',
};
