import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import type { StaffPlanningFileDto } from "@/lib/api/types";

import { uploadClientPlanning } from "./staff-planning-api";
import { UploadPlanningDialog } from "./upload-planning-dialog";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/components/ui/snackbar", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("./staff-planning-api", () => ({ uploadClientPlanning: vi.fn() }));

const uploadMock = vi.mocked(uploadClientPlanning);

const UPLOADED: StaffPlanningFileDto = {
  id: "plan-1",
  title: "Bloque 5",
  description: null,
  createdAt: "2026-12-09T15:00:00.000Z",
  uploadedByName: "Valentina",
};

const TOO_BIG_2_3_MB =
  "El PDF pesa 2,3 MB. El máximo es 1 MB. Probá exportarlo más liviano o elegí otro archivo.";
const NOT_PDF = "Solo se pueden subir archivos PDF.";

function fileOfSize(size: number, name = "plan.pdf", type = "application/pdf"): File {
  return new File([new Uint8Array(size)], name, { type });
}

function renderDialog() {
  const handlers = { onUploaded: vi.fn(), onClose: vi.fn() };
  render(<UploadPlanningDialog clientId="c1" clientName="Martina Silva" {...handlers} />);
  // The test files are not all PDFs on purpose: the dialog must reject them, not the file picker.
  return { ...handlers, user: userEvent.setup({ applyAccept: false }) };
}

function fileField(): HTMLInputElement {
  return screen.getByLabelText("Archivo PDF") as HTMLInputElement;
}

function uploadButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "Subir" }) as HTMLButtonElement;
}

function apiError(statusCode: number, code: string, message = "Mensaje del back.") {
  return new ApiError({ statusCode, code, message });
}

beforeEach(() => {
  vi.clearAllMocks();
  // Only the clock: user-event and the promises keep running on real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("UploadPlanningDialog", () => {
  it("names the client and says what happens after uploading", () => {
    renderDialog();

    expect(screen.getByRole("dialog", { name: "Subir planificación" })).toBeDefined();
    expect(screen.getByText("Para Martina Silva. La va a ver en su perfil apenas la subas.")).toBeDefined();
    expect(screen.getByText("Solo PDF, máximo 1 MB.")).toBeDefined();
  });

  it("explains the default title and counts the description", async () => {
    const { user } = renderDialog();

    expect(screen.getByText('Si lo dejás vacío se muestra "Planificación del 9 dic 2026".')).toBeDefined();
    expect(screen.getByText("0 / 280")).toBeDefined();

    await user.type(screen.getByLabelText("Descripción (opcional)"), "Semanas 1 a 4");

    expect(screen.getByText("13 / 280")).toBeDefined();
  });

  it("shows the size error right when a 2.3 MB PDF is chosen, disables Subir and sends nothing", async () => {
    const { user, onUploaded } = renderDialog();

    await user.upload(fileField(), fileOfSize(Math.floor(2.3 * 1024 * 1024), "periodizacion.pdf"));

    expect(screen.getByText(TOO_BIG_2_3_MB)).toBeDefined();
    expect(screen.getByText("2,3 MB")).toBeDefined();
    expect(fileField().getAttribute("aria-invalid")).toBe("true");
    expect(uploadButton().disabled).toBe(true);

    await user.click(uploadButton());

    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it.each([
    ["a PDF of 1 MB plus one byte", fileOfSize(1024 * 1024 + 1), "El PDF pesa 1,1 MB. El máximo es 1 MB. Probá exportarlo más liviano o elegí otro archivo."],
    ["a file of another type", fileOfSize(10, "nota.txt", "text/plain"), NOT_PDF],
    ["an empty file", fileOfSize(0), NOT_PDF],
  ])("rejects %s when it is chosen, disables Subir and sends nothing", async (_name, file, message) => {
    const { user, onUploaded } = renderDialog();

    await user.upload(fileField(), file);

    expect(screen.getByText(message)).toBeDefined();
    expect(uploadButton().disabled).toBe(true);

    await user.click(uploadButton());

    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("lets staff fix the file: choosing a valid PDF clears the error and enables Subir", async () => {
    const { user } = renderDialog();
    await user.upload(fileField(), fileOfSize(2 * 1024 * 1024));
    expect(uploadButton().disabled).toBe(true);

    await user.upload(fileField(), fileOfSize(640 * 1024));

    expect(screen.queryByText(/El PDF pesa/)).toBeNull();
    expect(uploadButton().disabled).toBe(false);
  });

  it("asks for a PDF when Subir is pressed with no file", async () => {
    const { user } = renderDialog();

    await user.click(uploadButton());

    expect(screen.getByText("Elegí un PDF.")).toBeDefined();
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it("shows the name and weight of a valid PDF and uploads the trimmed values", async () => {
    uploadMock.mockResolvedValue(UPLOADED);
    const { user, onUploaded } = renderDialog();
    const file = fileOfSize(640 * 1024, "bloque-5.pdf");

    await user.type(screen.getByLabelText("Título (opcional)"), "  Bloque 5  ");
    await user.upload(fileField(), file);

    expect(screen.getByText("bloque-5.pdf")).toBeDefined();
    expect(screen.getByText("640 KB")).toBeDefined();
    expect(uploadButton().disabled).toBe(false);

    await user.click(uploadButton());

    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(uploadMock).toHaveBeenCalledWith("c1", { title: "Bloque 5", description: null, file });
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith(UPLOADED));
    expect(showSnackbar).toHaveBeenCalledWith({ tone: "success", title: "Planificación subida." });
  });

  it("keeps the dialog open with what was typed when the server fails to store the PDF", async () => {
    uploadMock.mockRejectedValue(
      apiError(502, "PLANNING_UPLOAD_FAILED", "No pudimos subir el PDF. Probá de nuevo en un rato."),
    );
    const { user, onUploaded, onClose } = renderDialog();
    const file = fileOfSize(640 * 1024);
    await user.type(screen.getByLabelText("Título (opcional)"), "Bloque 5");
    await user.type(screen.getByLabelText("Descripción (opcional)"), "Semanas 1 a 4");
    await user.upload(fileField(), file);

    await user.click(uploadButton());

    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith({
        tone: "danger",
        title: "No pudimos subir el PDF. Probá de nuevo en un rato.",
      }),
    );
    expect(screen.getByRole("dialog", { name: "Subir planificación" })).toBeDefined();
    expect((screen.getByLabelText("Título (opcional)") as HTMLInputElement).value).toBe("Bloque 5");
    expect((screen.getByLabelText("Descripción (opcional)") as HTMLTextAreaElement).value).toBe("Semanas 1 a 4");
    expect(fileField().files?.[0]).toBe(file);
    expect(uploadButton().disabled).toBe(false);
    expect(onUploaded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("falls back to its own message when the failure has no JSON body", async () => {
    uploadMock.mockRejectedValue(new Error("network"));
    const { user } = renderDialog();
    await user.upload(fileField(), fileOfSize(10));

    await user.click(uploadButton());

    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith({
        tone: "danger",
        title: "No pudimos subir el PDF. Probá de nuevo en un rato.",
      }),
    );
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("shows the size error with the weight of the chosen file on a 413 without JSON (nginx)", async () => {
    uploadMock.mockRejectedValue(apiError(413, "UNKNOWN", "Request Entity Too Large"));
    const { user, onClose } = renderDialog();
    await user.upload(fileField(), fileOfSize(900 * 1024));

    await user.click(uploadButton());

    expect(await screen.findByText(/^El PDF pesa 900 KB\./)).toBeDefined();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(uploadButton().disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("shows the size error when the back answers PLANNING_FILE_TOO_LARGE", async () => {
    uploadMock.mockRejectedValue(apiError(413, "PLANNING_FILE_TOO_LARGE"));
    const { user } = renderDialog();
    await user.upload(fileField(), fileOfSize(640 * 1024));

    await user.click(uploadButton());

    expect(await screen.findByText(/^El PDF pesa 640 KB\. El máximo es 1 MB\./)).toBeDefined();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it.each([
    [415, "PLANNING_FILE_NOT_PDF"],
    [415, "UNKNOWN"],
  ])("shows the type error under the field on a %d (%s)", async (status, code) => {
    uploadMock.mockRejectedValue(apiError(status, code));
    const { user, onClose } = renderDialog();
    await user.upload(fileField(), fileOfSize(10));

    await user.click(uploadButton());

    expect(await screen.findByText(NOT_PDF)).toBeDefined();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("uploads once on a double click", async () => {
    uploadMock.mockResolvedValue(UPLOADED);
    const { user } = renderDialog();
    await user.upload(fileField(), fileOfSize(10));

    await user.dblClick(uploadButton());

    expect(uploadMock).toHaveBeenCalledTimes(1);
  });

  it("closes with Cancelar", async () => {
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onClose).toHaveBeenCalled();
  });
});
