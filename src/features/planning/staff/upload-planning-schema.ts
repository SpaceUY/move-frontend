import {
  formatFileSize,
  PLANNING_DESCRIPTION_MAX_LENGTH,
  PLANNING_FILE_MAX_BYTES,
  PLANNING_TITLE_MAX_LENGTH,
} from "../planning-format";
import type { UploadPlanningInput } from "./staff-planning-api";

export const PLANNING_NOT_PDF_ERROR = "Solo se pueden subir archivos PDF.";
const FILE_REQUIRED_ERROR = "Elegí un PDF.";

export interface UploadPlanningValues {
  title: string;
  description: string;
  file: File | null;
}

type UploadPlanningErrors = Partial<Record<"title" | "description" | "file", string>>;

export type UploadPlanningResult =
  | { ok: true; input: UploadPlanningInput }
  | { ok: false; errors: UploadPlanningErrors };

/** The message for a PDF over the limit, with the weight of the file that was chosen. */
export function fileTooBigError(bytes: number): string {
  return `El PDF pesa ${formatFileSize(bytes)}. El máximo es 1 MB. Probá exportarlo más liviano o elegí otro archivo.`;
}

// Some browsers leave the type empty; then the name decides (the back checks the content anyway).
function isPdf(file: File): boolean {
  if (file.type === "application/pdf") return true;
  return file.type === "" && file.name.toLowerCase().endsWith(".pdf");
}

/** What is wrong with the chosen file, if anything. Runs when the file is chosen, before anything is sent. */
export function fileError(file: File): string | undefined {
  if (file.size === 0 || !isPdf(file)) return PLANNING_NOT_PDF_ERROR;
  if (file.size > PLANNING_FILE_MAX_BYTES) return fileTooBigError(file.size);
  return undefined;
}

export function parseUploadPlanning(values: UploadPlanningValues): UploadPlanningResult {
  const errors: UploadPlanningErrors = {};
  const title = values.title.trim();
  const description = values.description.trim();

  if (title.length > PLANNING_TITLE_MAX_LENGTH) errors.title = `Máximo ${PLANNING_TITLE_MAX_LENGTH} caracteres.`;
  if (description.length > PLANNING_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Máximo ${PLANNING_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  const chosenError = values.file ? fileError(values.file) : FILE_REQUIRED_ERROR;
  if (chosenError) errors.file = chosenError;

  if (Object.keys(errors).length > 0 || !values.file) return { ok: false, errors };
  return { ok: true, input: { title: title || null, description: description || null, file: values.file } };
}
