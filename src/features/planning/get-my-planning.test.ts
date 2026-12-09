import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { apiFetchServer } from "@/lib/api/server";
import type { MyPlanningListDto } from "@/lib/api/types";

import { getMyPlanning } from "./get-my-planning";

vi.mock("@/lib/api/server");

const apiFetchServerMock = vi.mocked(apiFetchServer);

beforeEach(() => apiFetchServerMock.mockReset());

describe("getMyPlanning", () => {
  it("asks the API for the client's planning files and returns the parsed body", async () => {
    const body: MyPlanningListDto = {
      items: [{ id: "plan-1", title: null, description: null, createdAt: "2026-12-01T15:00:00.000Z" }],
    };
    apiFetchServerMock.mockResolvedValue(Response.json(body));

    await expect(getMyPlanning()).resolves.toEqual(body);
    expect(apiFetchServerMock).toHaveBeenCalledWith("/api/v1/me/planning");
  });

  it("throws the API's error when the request fails", async () => {
    apiFetchServerMock.mockResolvedValue(
      Response.json({ statusCode: 500, code: "INTERNAL", message: "x" }, { status: 500 }),
    );

    await expect(getMyPlanning()).rejects.toBeInstanceOf(ApiError);
  });
});
