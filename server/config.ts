/**
 * Permanent Google Drive music folder configuration.
 * All API routes are locked exclusively to this folder — users cannot submit custom links.
 */
export const PERMANENT_DRIVE_URL =
  'https://drive.google.com/drive/folders/1CAQRExrSMcOGZaCQy2D3Y4o_v6ivvZGP?usp=sharing';

export const PERMANENT_DRIVE_ID = '1CAQRExrSMcOGZaCQy2D3Y4o_v6ivvZGP';

// Refresh folder listing automatically when cache is older than 5 minutes
export const LIBRARY_CACHE_TTL_MS = 1000 * 60 * 5;
