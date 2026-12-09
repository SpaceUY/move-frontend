import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetchClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";

import {
  deleteClientPlanning,
  getClientPlanningLink,
  listClientPlanning,
  uploadClientPlanning,
} from "./staff-planning-api";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  apiFetchClient: vi.fn(),
}));

const apiFetchClientMock = vi.mocked(apiFetchClient);

const FILE_DTO = {
  id: "plan-1",
  title: "Bloque 5",
  description: null,
  createdAt: "2026-12-01T15:00:00.000Z",
  uploadedByName: "Valentina",
};

function pdf(): File {
  return new File(["%PDF-1.4"], "plan.pdf", { type: "application/pdf" });
}

beforeEach(() => vi.clearAllMocks());

describe("listClientPlanning", () => {
  it("asks for the client's planning files and returns the parsed list", async () => {
    const list = { items: [FILE_DTO], canUpload: true };
    apiFetchClientMock.mockResolvedValue(Response.json(list));

    await expect(listClientPlanning("client-1")).resolves.toEqual(list);
    expect(apiFetchClientMock).toHaveBeenCalledWith("/api/v1/staff/clients/client-1/planning");
  });

  it("throws the API's error when the list fails", async () => {
    apiFetchClientMock.mockResolvedValue(
      Response.json({ statusCode: 404, code: "CLIENT_NOT_FOUND", message: "x" }, { status: 404 }),
    );

    await expect(listClientPlanning("client-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("uploadClientPlanning", () => {
  it("posts the file, the title and the description as multipart without a Content-Type", async () => {
    apiFetchClientMock.mockResolvedValue(Response.json(FILE_DTO, { status: 201 }));
    const file = pdf();

    await expect(
      uploadClientPlanning("client-1", { title: "Bloque 5", description: "Fuerza", file }),
    ).resolves.toEqual(FILE_DTO);

    const [path, init] = apiFetchClientMock.mock.calls[0]!;
    expect(path).toBe("/api/v1/staff/clients/client-1/planning");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toBeUndefined();
    const form = init?.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get("file")).toBeInstanceOf(File);
    expect((form.get("file") as File).name).toBe("plan.pdf");
    expect(form.get("title")).toBe("Bloque 5");
    expect(form.get("description")).toBe("Fuerza");
  });

  it("leaves out the title and the description when they are null", async () => {
    apiFetchClientMock.mockResolvedValue(Response.json(FILE_DTO, { status: 201 }));

    await uploadClientPlanning("client-1", { title: null, description: null, file: pdf() });

    const form = apiFetchClientMock.mock.calls[0]![1]?.body as FormData;
    expect(form.has("file")).toBe(true);
    expect(form.has("title")).toBe(false);
    expect(form.has("description")).toBe(false);
  });

  it("throws the API's error, with its code, when the upload is rejected", async () => {
    apiFetchClientMock.mockResolvedValue(
      Response.json({ statusCode: 415, code: "PLANNING_FILE_NOT_PDF", message: "x" }, { status: 415 }),
    );

    const error = await uploadClientPlanning("client-1", { title: null, description: null, file: pdf() }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body.code).toBe("PLANNING_FILE_NOT_PDF");
  });
});

describe("deleteClientPlanning", () => {
  it("sends a DELETE for that file", async () => {
    apiFetchClientMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteClientPlanning("client-1", "plan 1")).resolves.toBeUndefined();
    expect(apiFetchClientMock).toHaveBeenCalledWith("/api/v1/staff/clients/client-1/planning/plan%201", {
      method: "DELETE",
    });
  });

  it("throws the API's error when the file is already gone", async () => {
    apiFetchClientMock.mockResolvedValue(
      Response.json({ statusCode: 404, code: "PLANNING_FILE_NOT_FOUND", message: "x" }, { status: 404 }),
    );

    await expect(deleteClientPlanning("client-1", "plan-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getClientPlanningLink", () => {
  it("asks for the signed link of that file", async () => {
    const link = { url: "https://files.test/p?sig=1", expiresAt: "2026-12-08T13:00:00.000Z" };
    apiFetchClientMock.mockResolvedValue(Response.json(link));

    await expect(getClientPlanningLink("client-1", "plan 1")).resolves.toEqual(link);
    expect(apiFetchClientMock).toHaveBeenCalledWith("/api/v1/staff/clients/client-1/planning/plan%201/file");
  });

  it("throws the API's error when the link fails", async () => {
    apiFetchClientMock.mockResolvedValue(
      Response.json({ statusCode: 404, code: "PLANNING_FILE_NOT_FOUND", message: "x" }, { status: 404 }),
    );

    await expect(getClientPlanningLink("client-1", "plan-1")).rejects.toBeInstanceOf(ApiError);
  });
});
