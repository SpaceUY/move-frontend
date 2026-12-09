import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";

import { getMyPlanning } from "./get-my-planning";
import { MyPlanningSection } from "./my-planning-section";

vi.mock("./get-my-planning");
vi.mock("./my-planning-card", () => ({
  MyPlanningCard: ({ files }: { files: unknown[] }) => <div>card with {files.length}</div>,
}));

const getMock = vi.mocked(getMyPlanning);

describe("MyPlanningSection", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it("hands the PDFs to the card", async () => {
    getMock.mockResolvedValue({
      items: [
        { id: "p2", title: null, description: null, createdAt: "2026-12-01T15:00:00.000Z" },
        { id: "p1", title: null, description: null, createdAt: "2026-10-01T15:00:00.000Z" },
      ],
    });

    render(await MyPlanningSection());

    expect(screen.getByText("card with 2")).toBeDefined();
  });

  it("keeps the page alive with an error card when the API fails", async () => {
    getMock.mockRejectedValue(new ApiError({ statusCode: 500, code: "INTERNAL", message: "x" }));

    render(await MyPlanningSection());

    expect(screen.getByRole("alert").textContent).toContain("No pudimos cargar tu planificación.");
  });
});
