import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { openReceipt } from "@/features/payments/staff/open-receipt";
import { ApiError } from "@/lib/api/errors";
import type { StaffPlanningFileDto, StaffPlanningListDto } from "@/lib/api/types";

import { ClientPlanningCard } from "./client-planning-card";
import { deleteClientPlanning, getClientPlanningLink, listClientPlanning } from "./staff-planning-api";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/components/ui/snackbar", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("@/features/payments/staff/open-receipt", () => ({ openReceipt: vi.fn() }));
vi.mock("./staff-planning-api", () => ({
  listClientPlanning: vi.fn(),
  deleteClientPlanning: vi.fn(),
  getClientPlanningLink: vi.fn(),
  uploadClientPlanning: vi.fn(),
}));
// The real dialog has its own spec; here only what the card does with its result matters.
vi.mock("./upload-planning-dialog", () => ({
  UploadPlanningDialog: ({
    onUploaded,
    onClose,
  }: {
    onUploaded(file: StaffPlanningFileDto): void;
    onClose(): void;
  }) => (
    <div role="dialog" aria-label="Subir planificación">
      <button type="button" onClick={() => onUploaded(NEW_FILE)}>
        Simular subida
      </button>
      <button type="button" onClick={onClose}>
        Cerrar subida
      </button>
    </div>
  ),
}));

const listMock = vi.mocked(listClientPlanning);
const deleteMock = vi.mocked(deleteClientPlanning);
const linkMock = vi.mocked(getClientPlanningLink);
const openMock = vi.mocked(openReceipt);

function file(id: string, title: string | null, createdAt: string, description: string | null = null): StaffPlanningFileDto {
  return { id, title, description, createdAt, uploadedByName: "Gianluca" };
}

const FOUR_FILES: StaffPlanningFileDto[] = [
  file("p4", "Bloque 4 · Fuerza máxima", "2026-12-01T15:00:00.000Z", "Semanas 13 a 16."),
  file("p3", "Bloque 3 · Hipertrofia", "2026-11-03T15:00:00.000Z"),
  file("p2", null, "2026-10-06T15:00:00.000Z"),
  file("p1", "Bloque 1 · Adaptación", "2026-09-08T15:00:00.000Z"),
];
const NEW_FILE = file("p5", "Bloque 5 · Potencia", "2026-12-09T15:00:00.000Z");

function list(items: StaffPlanningFileDto[], canUpload = true): StaffPlanningListDto {
  return { items, canUpload };
}

async function renderCard(result: StaffPlanningListDto = list(FOUR_FILES)) {
  listMock.mockResolvedValue(result);
  render(<ClientPlanningCard clientId="c1" clientName="Martina Silva" />);
  const user = userEvent.setup();
  await screen.findByText("Periodización");
  await waitFor(() => expect(screen.queryByText("Cargando…")).toBeNull());
  return user;
}

async function openAllAndPickDelete(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(screen.getByRole("button", { name: /Ver todas/ }));
  const dialog = screen.getByRole("dialog", { name: "Periodización de Martina Silva" });
  await user.click(within(dialog).getByRole("button", { name: `Acciones de ${title}` }));
  await user.click(within(dialog).getByRole("menuitem", { name: "Eliminar" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  openMock.mockResolvedValue(true);
});

describe("ClientPlanningCard", () => {
  describe("loading", () => {
    it("shows a loading state while the list is being asked for", () => {
      listMock.mockReturnValue(new Promise(() => undefined));
      render(<ClientPlanningCard clientId="c1" clientName="Martina Silva" />);

      expect(screen.getByRole("status").textContent).toContain("Cargando…");
    });

    it("shows the failure with a Reintentar button that asks again", async () => {
      listMock.mockRejectedValueOnce(new Error("boom"));
      render(<ClientPlanningCard clientId="c1" clientName="Martina Silva" />);
      const user = userEvent.setup();

      expect(await screen.findByText("No pudimos cargar la planificación.")).toBeDefined();

      listMock.mockResolvedValueOnce(list(FOUR_FILES));
      await user.click(screen.getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByText("4 PDF")).toBeDefined();
      expect(listMock).toHaveBeenCalledTimes(2);
      expect(listMock).toHaveBeenLastCalledWith("c1");
    });
  });

  describe("with PDFs", () => {
    it("shows the count, the latest one and the two buttons", async () => {
      await renderCard();

      expect(screen.getByText("4 PDF")).toBeDefined();
      expect(screen.getByText("Bloque 4 · Fuerza máxima")).toBeDefined();
      expect(screen.getByText("Último · subido el 1 dic 2026")).toBeDefined();
      expect(screen.getByRole("button", { name: "+ Subir PDF" })).toBeDefined();
      expect(screen.getByRole("button", { name: "Ver todas (4)" })).toBeDefined();
    });

    it("opens the latest PDF through openReceipt with that planning's link", async () => {
      const user = await renderCard();
      linkMock.mockResolvedValue({ url: "https://files.test/p4.pdf" } as never);

      await user.click(screen.getByRole("button", { name: "Ver PDF ↗" }));

      expect(openMock).toHaveBeenCalledTimes(1);
      const getLink = openMock.mock.calls[0]![0];
      await getLink();
      expect(linkMock).toHaveBeenCalledWith("c1", "p4");
      expect(showSnackbar).not.toHaveBeenCalled();
    });

    it("warns when the PDF could not be opened", async () => {
      const user = await renderCard();
      openMock.mockResolvedValue(false);

      await user.click(screen.getByRole("button", { name: "Ver PDF ↗" }));

      await waitFor(() =>
        expect(showSnackbar).toHaveBeenCalledWith({ tone: "danger", title: "No pudimos abrir el PDF. Probá de nuevo." }),
      );
    });

    it("puts a freshly uploaded PDF first, as the current one", async () => {
      const user = await renderCard();

      await user.click(screen.getByRole("button", { name: "+ Subir PDF" }));
      await user.click(screen.getByRole("button", { name: "Simular subida" }));

      expect(screen.queryByRole("dialog", { name: "Subir planificación" })).toBeNull();
      expect(screen.getByText("5 PDF")).toBeDefined();
      expect(screen.getByText("Bloque 5 · Potencia")).toBeDefined();
      expect(screen.getByText("Último · subido el 9 dic 2026")).toBeDefined();
      expect(screen.getByRole("button", { name: "Ver todas (5)" })).toBeDefined();
    });
  });

  describe("without PDFs", () => {
    it("shows the empty text and + Subir PDF, with no Ver todas", async () => {
      await renderCard(list([]));

      expect(screen.getByText("Todavía no subiste ninguna planificación")).toBeDefined();
      expect(screen.getByRole("button", { name: "+ Subir PDF" })).toBeDefined();
      expect(screen.queryByRole("button", { name: /Ver todas/ })).toBeNull();
      expect(screen.queryByRole("button", { name: "Ver PDF ↗" })).toBeNull();
    });
  });

  describe("when this environment cannot store PDFs", () => {
    it("disables + Subir PDF and says why", async () => {
      const user = await renderCard(list(FOUR_FILES, false));

      const upload = screen.getByRole("button", { name: "+ Subir PDF" }) as HTMLButtonElement;
      expect(upload.disabled).toBe(true);
      expect(screen.getByText("Subir PDF no está disponible todavía.")).toBeDefined();
      expect(upload.getAttribute("aria-describedby")).toBe(
        screen.getByText("Subir PDF no está disponible todavía.").id,
      );

      await user.click(upload);
      expect(screen.queryByRole("dialog", { name: "Subir planificación" })).toBeNull();
    });

    it("shows no help when uploading is available", async () => {
      await renderCard();

      expect(screen.queryByText("Subir PDF no está disponible todavía.")).toBeNull();
    });
  });

  describe("Ver todas", () => {
    it("lists every PDF with a menu on each row, and opens the one picked", async () => {
      const user = await renderCard();
      linkMock.mockResolvedValue({ url: "https://files.test/p3.pdf" } as never);

      await user.click(screen.getByRole("button", { name: "Ver todas (4)" }));

      const dialog = screen.getByRole("dialog", { name: "Periodización de Martina Silva" });
      expect(within(dialog).getByText("4 PDF · el más nuevo arriba")).toBeDefined();
      expect(within(dialog).getAllByRole("button", { name: /^Acciones de / })).toHaveLength(4);
      expect(within(dialog).getByRole("button", { name: "Acciones de Planificación del 6 oct 2026" })).toBeDefined();

      await user.click(within(dialog).getAllByRole("button", { name: "Ver PDF ↗" })[1]!);
      await openMock.mock.calls[0]![0]();
      expect(linkMock).toHaveBeenCalledWith("c1", "p3");
    });

    it("closes with the ✕", async () => {
      const user = await renderCard();

      await user.click(screen.getByRole("button", { name: "Ver todas (4)" }));
      await user.click(screen.getByRole("button", { name: "Cerrar" }));

      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("deleting", () => {
    it("asks first, naming the PDF and the client, and deletes nothing until confirmed", async () => {
      const user = await renderCard();

      await openAllAndPickDelete(user, "Bloque 3 · Hipertrofia");

      const confirm = screen.getByRole("dialog", { name: "¿Eliminar Bloque 3 · Hipertrofia?" });
      expect(
        within(confirm).getByText("Martina Silva deja de verla. No se puede deshacer desde la app."),
      ).toBeDefined();
      expect(deleteMock).not.toHaveBeenCalled();

      await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));

      expect(deleteMock).not.toHaveBeenCalled();
      expect(screen.getByText("4 PDF")).toBeDefined();
    });

    it("takes the PDF out of the list and says so", async () => {
      const user = await renderCard();
      deleteMock.mockResolvedValue(undefined);

      await openAllAndPickDelete(user, "Bloque 3 · Hipertrofia");
      await user.click(
        within(screen.getByRole("dialog", { name: "¿Eliminar Bloque 3 · Hipertrofia?" })).getByRole("button", {
          name: "Eliminar",
        }),
      );

      await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("c1", "p3"));
      expect(showSnackbar).toHaveBeenCalledWith({ tone: "success", title: "Planificación eliminada." });
      expect(screen.getByText("3 PDF")).toBeDefined();
      // The history dialog stays open behind, so the latest title shows twice: on the card and in the list.
      expect(screen.getAllByText("Bloque 4 · Fuerza máxima")).toHaveLength(2);
      const history = screen.getByRole("dialog", { name: "Periodización de Martina Silva" });
      expect(within(history).queryByText("Bloque 3 · Hipertrofia")).toBeNull();
    });

    it("makes the previous PDF the current one when the current one is deleted", async () => {
      const user = await renderCard();
      deleteMock.mockResolvedValue(undefined);

      await openAllAndPickDelete(user, "Bloque 4 · Fuerza máxima");
      await user.click(
        within(screen.getByRole("dialog", { name: "¿Eliminar Bloque 4 · Fuerza máxima?" })).getByRole("button", {
          name: "Eliminar",
        }),
      );

      await waitFor(() => expect(deleteMock).toHaveBeenCalledWith("c1", "p4"));
      await user.click(screen.getByRole("button", { name: "Cerrar" }));
      expect(screen.getByText("3 PDF")).toBeDefined();
      expect(screen.getByText("Bloque 3 · Hipertrofia")).toBeDefined();
      expect(screen.getByText("Último · subido el 3 nov 2026")).toBeDefined();
      expect(screen.queryByText("Bloque 4 · Fuerza máxima")).toBeNull();
    });

    it("goes back to the empty state when the last PDF is deleted", async () => {
      const user = await renderCard(list([FOUR_FILES[0]!]));
      deleteMock.mockResolvedValue(undefined);

      await openAllAndPickDelete(user, "Bloque 4 · Fuerza máxima");
      await user.click(
        within(screen.getByRole("dialog", { name: "¿Eliminar Bloque 4 · Fuerza máxima?" })).getByRole("button", {
          name: "Eliminar",
        }),
      );

      expect(await screen.findByText("Todavía no subiste ninguna planificación")).toBeDefined();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("button", { name: /Ver todas/ })).toBeNull();
      expect(screen.getByRole("button", { name: "+ Subir PDF" })).toBeDefined();
    });

    it("asks the server again when the PDF was already gone", async () => {
      const user = await renderCard();
      deleteMock.mockRejectedValue(
        new ApiError({ statusCode: 404, code: "PLANNING_FILE_NOT_FOUND", message: "No existe." }),
      );

      await openAllAndPickDelete(user, "Bloque 3 · Hipertrofia");
      listMock.mockResolvedValueOnce(list([FOUR_FILES[0]!, FOUR_FILES[2]!, FOUR_FILES[3]!]));
      await user.click(
        within(screen.getByRole("dialog", { name: "¿Eliminar Bloque 3 · Hipertrofia?" })).getByRole("button", {
          name: "Eliminar",
        }),
      );

      await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
      expect(await screen.findByText("3 PDF")).toBeDefined();
      expect(screen.queryByRole("dialog", { name: "¿Eliminar Bloque 3 · Hipertrofia?" })).toBeNull();
    });

    it("keeps the list and warns when the delete fails for another reason", async () => {
      const user = await renderCard();
      deleteMock.mockRejectedValue(new Error("boom"));

      await openAllAndPickDelete(user, "Bloque 3 · Hipertrofia");
      await user.click(
        within(screen.getByRole("dialog", { name: "¿Eliminar Bloque 3 · Hipertrofia?" })).getByRole("button", {
          name: "Eliminar",
        }),
      );

      await waitFor(() =>
        expect(showSnackbar).toHaveBeenCalledWith({
          tone: "danger",
          title: "No pudimos eliminar la planificación. Probá de nuevo.",
        }),
      );
      expect(screen.getByText("4 PDF")).toBeDefined();
      expect(listMock).toHaveBeenCalledTimes(1);
    });
  });
});
