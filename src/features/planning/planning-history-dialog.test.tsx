import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PlanningHistoryDialog, type PlanningHistoryItem } from "./planning-history-dialog";

const FILES: PlanningHistoryItem[] = [
  {
    id: "p3",
    title: "Bloque 4 · Fuerza máxima",
    description: "Semanas 13 a 16. Bajamos volumen y subimos intensidad.",
    createdAt: "2026-12-01T15:00:00.000Z",
    uploadedByName: "Gianluca",
  },
  {
    id: "p2",
    title: null,
    description: null,
    createdAt: "2026-10-06T15:00:00.000Z",
    uploadedByName: "Valentina",
  },
];

const CLIENT_FILES: PlanningHistoryItem[] = FILES.map(({ id, title, description, createdAt }) => ({
  id,
  title,
  description,
  createdAt,
}));

function renderDialog(overrides: Partial<Parameters<typeof PlanningHistoryDialog>[0]> = {}) {
  const props = {
    title: "Periodización de Martina Silva",
    files: FILES,
    onOpen: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(<PlanningHistoryDialog {...props} />);
  return { ...view, props };
}

const rows = () => screen.getAllByRole("listitem");

describe("PlanningHistoryDialog", () => {
  it("shows the title, the count and one row per file, newest first", () => {
    renderDialog();

    expect(screen.getByRole("dialog", { name: "Periodización de Martina Silva" })).toBeDefined();
    expect(screen.getByText("2 PDF · el más nuevo arriba")).toBeDefined();
    expect(rows()).toHaveLength(2);
    expect(within(rows()[0]).getByText("Bloque 4 · Fuerza máxima")).toBeDefined();
    expect(within(rows()[1]).getByText("Planificación del 6 oct 2026")).toBeDefined();
  });

  it("marks only the first file as Actual", () => {
    renderDialog();

    expect(screen.getAllByText("Actual")).toHaveLength(1);
    expect(within(rows()[0]).getByText("Actual")).toBeDefined();
  });

  it("shows the full description of the files that have one", () => {
    renderDialog();

    expect(screen.getByText("Semanas 13 a 16. Bajamos volumen y subimos intensidad.")).toBeDefined();
  });

  it("shows the date and who uploaded it only when the name is there", () => {
    const { unmount } = renderDialog();
    expect(screen.getByText("1 dic 2026 · subido por Gianluca")).toBeDefined();
    expect(screen.getByText("6 oct 2026 · subido por Valentina")).toBeDefined();
    unmount();

    renderDialog({ files: CLIENT_FILES });
    expect(screen.getByText("1 dic 2026")).toBeDefined();
    expect(screen.getByText("6 oct 2026")).toBeDefined();
    expect(screen.queryByText(/subido por/)).toBeNull();
  });

  it("Ver PDF calls onOpen with the id of that row", async () => {
    const { props } = renderDialog();

    await userEvent.setup().click(within(rows()[1]).getByRole("button", { name: "Ver PDF ↗" }));

    expect(props.onOpen).toHaveBeenCalledTimes(1);
    expect(props.onOpen).toHaveBeenCalledWith("p2");
  });

  it("closes with Escape and with the Cerrar button", async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();

    await user.keyboard("{Escape}");
    expect(props.onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("renders the menu of each row when renderMenu is given", () => {
    renderDialog({ renderMenu: (file) => <span data-testid="row-menu">{`menu ${file.id}`}</span> });

    expect(screen.getAllByTestId("row-menu").map((node) => node.textContent)).toEqual(["menu p3", "menu p2"]);
  });

  it("leaves room under the last row for its menu, and only when there is a menu", () => {
    const { unmount } = renderDialog({ renderMenu: (file) => <span>{`menu ${file.id}`}</span> });
    expect(screen.getAllByRole("listitem")[1].className).toContain("last:pb-14");
    unmount();

    renderDialog();
    expect(screen.getAllByRole("listitem")[1].className).not.toContain("last:pb-14");
  });

  it("has no menu without renderMenu", () => {
    renderDialog();

    expect(screen.queryByTestId("row-menu")).toBeNull();
  });
});
