import { ApiError } from "@/lib/api/errors";

// Set by apiFetchClient's body parser when the response was not JSON (a proxy such as nginx).
export const NON_JSON_CODE = "UNKNOWN";

export const PLANNING_ERROR_CODES = {
  FILE_TOO_LARGE: "PLANNING_FILE_TOO_LARGE",
  FILE_NOT_PDF: "PLANNING_FILE_NOT_PDF",
  UPLOAD_UNAVAILABLE: "PLANNING_UPLOAD_UNAVAILABLE",
  UPLOAD_FAILED: "PLANNING_UPLOAD_FAILED",
  NOT_FOUND: "PLANNING_FILE_NOT_FOUND",
} as const;

export function planningErrorCode(error: unknown): string | null {
  return error instanceof ApiError ? error.body.code : null;
}

/** The back's message when it sent one; a reply that was not JSON (a proxy) or an empty message gives `fallback`. */
export function planningErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError) || error.body.code === NON_JSON_CODE) return fallback;
  return error.body.message || fallback;
}
