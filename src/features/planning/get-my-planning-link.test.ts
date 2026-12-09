import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetchClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";

import { getMyPlanningLink } from "./get-my-planning-link";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  apiFetchClient: vi.fn(),
}));

const apiFetchClientMock = vi.mocked(apiFetchClient);

beforeEach(() => vi.clearAllMocks());

describe("getMyPlanningLink", () => {
  it("asks for the client's own planning link, with the id encoded", async () => {
    const link = { url: "https://files.test/p?sig=1", expiresAt: "2026-12-08T13:00:00.000Z" };
    apiFetchClientMock.mockResolvedValue(Response.json(link));

    await expect(getMyPlanningLink("plan 1")).resolves.toEqual(link);
    expect(apiFetchClientMock).toHaveBeenCalledWith("/api/v1/me/planning/plan%201/file");
  });

  it("throws the API's error when the file is not theirs", async () => {
    apiFetchClientMock.mockResolvedValue(
      Response.json({ statusCode: 404, code: "PLANNING_FILE_NOT_FOUND", message: "x" }, { status: 404 }),
    );

    await expect(getMyPlanningLink("plan-1")).rejects.toBeInstanceOf(ApiError);
  });
});
