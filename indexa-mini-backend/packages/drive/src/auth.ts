/**
 * Google Drive authentication helper.
 * Uses Application Default Credentials (ADC) — no JSON keys in repo.
 */

import { google } from 'googleapis';
import { type drive_v3 } from 'googleapis';

/** Read-only scopes for Drive metadata discovery. */
const DRIVE_SCOPES = [
	'https://www.googleapis.com/auth/drive.readonly',
] as const;

/**
 * Creates an authenticated Google Drive v3 client using ADC.
 * In Cloud Run, uses the attached service account automatically.
 * Locally, uses `gcloud auth application-default login` credentials.
 */
export function createDriveService(): drive_v3.Drive {
	const auth = new google.auth.GoogleAuth({
		scopes: [...DRIVE_SCOPES],
	});

	return google.drive({ version: 'v3', auth });
}

export { DRIVE_SCOPES };
