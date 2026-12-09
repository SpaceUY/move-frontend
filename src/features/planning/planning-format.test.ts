import { describe, expect, it } from "vitest";

import {
  PLANNING_DESCRIPTION_MAX_LENGTH,
  PLANNING_FILE_MAX_BYTES,
  PLANNING_TITLE_MAX_LENGTH,
  formatFileSize,
  formatPlanningDate,
  planningTitle,
} from "./planning-format";

describe("planning limits", () => {
  it("allows a PDF of 1 MB, a title of 80 characters and a description of 280", () => {
    expect(PLANNING_FILE_MAX_BYTES).toBe(1024 * 1024);
    expect(PLANNING_TITLE_MAX_LENGTH).toBe(80);
    expect(PLANNING_DESCRIPTION_MAX_LENGTH).toBe(280);
  });
});

describe("formatPlanningDate", () => {
  it("shows the day, the short month and the year", () => {
    expect(formatPlanningDate("2026-12-01T15:00:00.000Z")).toBe("1 dic 2026");
    expect(formatPlanningDate("2026-10-06T15:00:00.000Z")).toBe("6 oct 2026");
  });

  it("shows the Montevideo day for a time just after midnight UTC", () => {
    // 01:30 UTC is 22:30 of the previous day in Montevideo (UTC-3).
    expect(formatPlanningDate("2026-12-02T01:30:00.000Z")).toBe("1 dic 2026");
  });

  it("changes day exactly at midnight in Montevideo", () => {
    expect(formatPlanningDate("2026-12-01T02:59:59.000Z")).toBe("30 nov 2026");
    expect(formatPlanningDate("2026-12-01T03:00:00.000Z")).toBe("1 dic 2026");
  });

  it("uses the previous year for the first hours of January in UTC", () => {
    expect(formatPlanningDate("2027-01-01T01:00:00.000Z")).toBe("31 dic 2026");
  });
});

describe("planningTitle", () => {
  const createdAt = "2026-10-06T15:00:00.000Z";

  it("shows the title when there is one", () => {
    expect(planningTitle({ title: "Bloque 5", createdAt: "2026-12-01T15:00:00.000Z" })).toBe("Bloque 5");
  });

  it("falls back to the upload date when the title is null", () => {
    expect(planningTitle({ title: null, createdAt })).toBe("Planificación del 6 oct 2026");
  });

  it("falls back to the upload date when the title is only spaces", () => {
    expect(planningTitle({ title: "   ", createdAt })).toBe("Planificación del 6 oct 2026");
  });

  it("falls back to the upload date when the title is empty", () => {
    expect(planningTitle({ title: "", createdAt })).toBe("Planificación del 6 oct 2026");
  });

  it("falls back to the Montevideo day when the upload was just after midnight UTC", () => {
    expect(planningTitle({ title: null, createdAt: "2026-12-02T01:30:00.000Z" })).toBe("Planificación del 1 dic 2026");
  });
});

describe("formatFileSize", () => {
  it("shows kilobytes below 1 MB", () => {
    expect(formatFileSize(640 * 1024)).toBe("640 KB");
  });

  it("shows megabytes with a decimal comma", () => {
    expect(formatFileSize(2.3 * 1024 * 1024)).toBe("2,3 MB");
  });

  it("drops the decimal of whole megabytes", () => {
    expect(formatFileSize(1024 * 1024)).toBe("1 MB");
    expect(formatFileSize(3 * 1024 * 1024)).toBe("3 MB");
  });

  it("rounds up so a file over the limit never shows as 1 MB", () => {
    expect(formatFileSize(1024 * 1024 + 1)).toBe("1,1 MB");
  });
});
