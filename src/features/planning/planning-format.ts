export const PLANNING_FILE_MAX_BYTES = 1 * 1024 * 1024;
export const PLANNING_TITLE_MAX_LENGTH = 80;
export const PLANNING_DESCRIPTION_MAX_LENGTH = 280;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "1 dic 2026", on the Montevideo calendar day (an upload near midnight UTC belongs to the day before). */
export function formatPlanningDate(iso: string): string {
  const [year, month, day] = new Date(iso)
    .toLocaleDateString("en-CA", { timeZone: "America/Montevideo" })
    .split("-")
    .map(Number);
  return `${day} ${MONTHS[month! - 1]} ${year}`;
}

/** The title the staff wrote, or "Planificación del [date]" when there is none (null, empty or only spaces). */
export function planningTitle(file: { title: string | null; createdAt: string }): string {
  const title = file.title?.trim();
  return title ? title : `Planificación del ${formatPlanningDate(file.createdAt)}`;
}

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

/** "640 KB" or "2,3 MB". Rounds up, so a file over the limit never shows as "1 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < BYTES_PER_MB) return `${Math.ceil(bytes / BYTES_PER_KB)} KB`;
  // The tiny subtraction absorbs floating-point noise (2.3 MB would otherwise become 2,4 MB).
  const tenths = Math.ceil((bytes / BYTES_PER_MB) * 10 - 1e-6);
  const whole = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return `${decimal === 0 ? whole : `${whole},${decimal}`} MB`;
}
