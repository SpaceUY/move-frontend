import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanningMenu } from "./planning-menu";

const onDelete = vi.fn();

function renderMenu() {
  return render(<PlanningMenu label="Bloque 5" onDelete={onDelete} />);
}

function trigger(): HTMLElement {
  return screen.getByRole("button", { name: "Acciones de Bloque 5" });
}

describe("PlanningMenu", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("starts closed and opens with a single Eliminar item in the danger style", async () => {
    renderMenu();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");

    await userEvent.setup().click(trigger());

    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    const items = screen.getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Eliminar"]);
    expect(items[0].className).toContain("text-danger");
  });

  it("Eliminar calls onDelete and closes the menu", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(trigger());

    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Escape closes it and gives the focus back to the button", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(trigger());

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("a click outside closes it", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(trigger());

    await user.click(document.body);

    expect(screen.queryByRole("menu")).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("Escape does not reach the listeners of a dialog around it", async () => {
    const user = userEvent.setup();
    const outsideListener = vi.fn();
    document.addEventListener("keydown", outsideListener);
    renderMenu();
    await user.click(trigger());

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(outsideListener).not.toHaveBeenCalled();
    document.removeEventListener("keydown", outsideListener);
  });
});
