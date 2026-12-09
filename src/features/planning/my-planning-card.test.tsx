import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { openReceipt } from "@/features/payments/staff/open-receipt";
import type { MyPlanningFileDto } from "@/lib/api/types";

import { getMyPlanningLink } from "./get-my-planning-link";
import { MyPlanningCard } from "./my-planning-card";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/components/ui/snackbar", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("@/features/payments/staff/open-receipt", () => ({ openReceipt: vi.fn() }));
vi.mock("./get-my-planning-link", () => ({ getMyPlanningLink: vi.fn() }));

const openMock = vi.mocked(openReceipt);
const linkMock = vi.mocked(getMyPlanningLink);

const FILES: MyPlanningFileDto[] = [
  {
    id: "p3",
    title: "Bloque 3 · Fuerza máxima",
    description: "Semanas 13 a 16. Bajamos volumen y subimos intensidad.",
    createdAt: "2026-12-01T15:00:00.000Z",
  },
  { id: "p2", title: null, description: null, createdAt: "2026-10-06T15:00:00.000Z" },
  { id: "p1", title: "Bloque 1 · Adaptación", description: null, createdAt: "2026-09-08T15:00:00.000Z" },
];

beforeEach(() => {
  vi.clearAllMocks();
  openMock.mockResolvedValue(true);
});

describe("MyPlanningCard", () => {
  it("shows the current planning with its title, date and description", () => {
    render(<MyPlanningCard files={FILES} />);

    expect(screen.getByText("Mi planificación")).toBeDefined();
    expect(screen.getByText("Actual")).toBeDefined();
    expect(screen.getByText("Bloque 3 · Fuerza máxima")).toBeDefined();
    expect(screen.getByText("Desde el 1 dic 2026")).toBeDefined();
    expect(screen.getByText("Semanas 13 a 16. Bajamos volumen y subimos intensidad.")).toBeDefined();
  });

  it("opens the current PDF through the client's own link", async () => {
    const user = userEvent.setup();
    render(<MyPlanningCard files={FILES} />);

    await user.click(screen.getByRole("button", { name: "Ver PDF ↗" }));

    expect(openMock).toHaveBeenCalledTimes(1);
    const getLink = openMock.mock.calls[0]![0];
    await getLink();
    expect(linkMock).toHaveBeenCalledWith("p3");
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("warns when the PDF could not be opened", async () => {
    openMock.mockResolvedValue(false);
    const user = userEvent.setup();
    render(<MyPlanningCard files={FILES} />);

    await user.click(screen.getByRole("button", { name: "Ver PDF ↗" }));

    expect(showSnackbar).toHaveBeenCalledWith({ tone: "danger", title: "No pudimos abrir el PDF. Probá de nuevo." });
  });

  it("opens the history with every PDF, and no menu nor uploader", async () => {
    const user = userEvent.setup();
    render(<MyPlanningCard files={FILES} />);

    await user.click(screen.getByRole("button", { name: "Ver anteriores (2) →" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("3 PDF · el más nuevo arriba")).toBeDefined();
    expect(within(dialog).getByText("Bloque 1 · Adaptación")).toBeDefined();
    expect(within(dialog).getByText("Planificación del 6 oct 2026")).toBeDefined();
    expect(within(dialog).queryByText(/subido por/)).toBeNull();
    expect(within(dialog).queryByRole("button", { name: /Acciones de/ })).toBeNull();

    await user.click(within(dialog).getAllByRole("button", { name: "Ver PDF ↗" })[2]!);
    await openMock.mock.calls[0]![0]();
    expect(linkMock).toHaveBeenCalledWith("p1");
  });

  it("hides 'Ver anteriores' when there is only one PDF", () => {
    render(<MyPlanningCard files={[FILES[0]!]} />);

    expect(screen.getByText("Bloque 3 · Fuerza máxima")).toBeDefined();
    expect(screen.queryByRole("button", { name: /Ver anteriores/ })).toBeNull();
  });

  it("shows the empty message when there is no PDF", () => {
    render(<MyPlanningCard files={[]} />);

    expect(screen.getByText("Mi planificación")).toBeDefined();
    expect(screen.getByText("Todavía no está cargada")).toBeDefined();
    expect(screen.getByText("Cuando tu profesional la suba, la vas a ver acá.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Ver PDF ↗" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ver anteriores/ })).toBeNull();
  });
});
