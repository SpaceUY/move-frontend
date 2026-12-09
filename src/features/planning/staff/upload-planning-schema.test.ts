import { describe, expect, it } from "vitest";

import { PLANNING_FILE_MAX_BYTES } from "../planning-format";
import { fileError, parseUploadPlanning } from "./upload-planning-schema";

const TOO_BIG_2_3_MB =
  "El PDF pesa 2,3 MB. El máximo es 1 MB. Probá exportarlo más liviano o elegí otro archivo.";
const NOT_PDF = "Solo se pueden subir archivos PDF.";

function fileOfSize(size: number, name = "plan.pdf", type = "application/pdf"): File {
  return new File([new Uint8Array(size)], name, { type });
}

function values(overrides: Partial<{ title: string; description: string; file: File | null }> = {}) {
  return { title: "", description: "", file: fileOfSize(10), ...overrides };
}

describe("fileError", () => {
  it("says how much a 2.3 MB PDF weighs and what the limit is", () => {
    expect(fileError(fileOfSize(Math.floor(2.3 * 1024 * 1024)))).toBe(TOO_BIG_2_3_MB);
  });

  it("rejects a PDF of the limit plus one byte", () => {
    expect(fileError(fileOfSize(PLANNING_FILE_MAX_BYTES + 1))).toBe(
      "El PDF pesa 1,1 MB. El máximo es 1 MB. Probá exportarlo más liviano o elegí otro archivo.",
    );
  });

  it("accepts a PDF of exactly 1 MB", () => {
    expect(fileError(fileOfSize(PLANNING_FILE_MAX_BYTES))).toBeUndefined();
  });

  it("rejects an empty file even when it says it is a PDF", () => {
    expect(fileError(fileOfSize(0))).toBe(NOT_PDF);
  });

  it("rejects a file of another type", () => {
    expect(fileError(fileOfSize(10, "nota.txt", "text/plain"))).toBe(NOT_PDF);
  });

  it("accepts a file with no type when the name ends in .pdf", () => {
    expect(fileError(fileOfSize(10, "PLAN.PDF", ""))).toBeUndefined();
    expect(fileError(fileOfSize(10, "plan.docx", ""))).toBe(NOT_PDF);
  });
});

describe("parseUploadPlanning", () => {
  it("returns the trimmed values and the file", () => {
    const file = fileOfSize(10);
    const result = parseUploadPlanning(values({ title: "  Bloque 5  ", description: " Semanas 1 a 4 ", file }));

    expect(result).toEqual({ ok: true, input: { title: "Bloque 5", description: "Semanas 1 a 4", file } });
  });

  it("turns a title and a description of only spaces into null", () => {
    const result = parseUploadPlanning(values({ title: "   ", description: "  \n " }));

    expect(result).toMatchObject({ ok: true, input: { title: null, description: null } });
  });

  it("asks for a PDF when there is no file", () => {
    expect(parseUploadPlanning(values({ file: null }))).toEqual({ ok: false, errors: { file: "Elegí un PDF." } });
  });

  it("reports the file error of a big file", () => {
    const result = parseUploadPlanning(values({ file: fileOfSize(Math.floor(2.3 * 1024 * 1024)) }));

    expect(result).toEqual({ ok: false, errors: { file: TOO_BIG_2_3_MB } });
  });

  it("limits the title to 80 characters and the description to 280", () => {
    const result = parseUploadPlanning(values({ title: "a".repeat(81), description: "b".repeat(281) }));

    expect(result).toEqual({
      ok: false,
      errors: { title: "Máximo 80 caracteres.", description: "Máximo 280 caracteres." },
    });
    expect(parseUploadPlanning(values({ title: "a".repeat(80), description: "b".repeat(280) })).ok).toBe(true);
  });
});
