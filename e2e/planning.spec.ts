import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { setOwner, setScenario } from "./support/use-scenario";

const ANA_RECORD = "/staff/clients/client-ana-gomez";
const PLANNING_TITLE = "Bloque 5 · Potencia";
const EMPTY_TEXT = "Todavía no subiste ninguna planificación";

test.describe("Planning PDFs", () => {
  test("staff uploads a planning PDF in the client's record, sees it as the current one and deletes it", async ({
    page,
    baseURL,
  }) => {
    // Its own staff client, so the PDFs of this test never show up in another one running in parallel.
    await setScenario(page.context(), baseURL!, "staff-clients-planning");
    await setOwner(page.context(), baseURL!, randomUUID());
    await page.goto(ANA_RECORD);

    await expect(page.getByRole("heading", { level: 1, name: "Ana Gómez" })).toBeVisible();
    await expect(page.getByText("Periodización", { exact: true })).toBeVisible();
    await expect(page.getByText(EMPTY_TEXT)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Ver todas/ })).toHaveCount(0);

    await page.getByRole("button", { name: "+ Subir PDF" }).click();
    const uploadDialog = page.getByRole("dialog", { name: "Subir planificación" });
    await uploadDialog.getByLabel("Título (opcional)").fill(PLANNING_TITLE);
    await uploadDialog.locator("input[type=file]").setInputFiles({
      name: "bloque-5.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%fake planning for the e2e\n"),
    });
    await uploadDialog.getByRole("button", { name: "Subir", exact: true }).click();

    await expect(page.getByText("Planificación subida.")).toBeVisible();
    await expect(uploadDialog).toHaveCount(0);
    await expect(page.getByText(PLANNING_TITLE)).toBeVisible();
    await expect(page.getByText(/^Último · subido el \d{1,2} \w{3} \d{4}$/)).toBeVisible();
    await expect(page.getByText("1 PDF", { exact: true })).toBeVisible();
    await expect(page.getByText(EMPTY_TEXT)).toHaveCount(0);

    await page.getByRole("button", { name: "Ver todas (1)" }).click();
    const history = page.getByRole("dialog", { name: "Periodización de Ana Gómez" });
    await expect(history.getByText("Actual")).toBeVisible();
    await expect(history.getByText(PLANNING_TITLE)).toBeVisible();
    await expect(history.getByText(/· subido por Lucía Gómez$/)).toBeVisible();

    await history.getByRole("button", { name: `Acciones de ${PLANNING_TITLE}` }).click();
    await page.getByRole("menuitem", { name: "Eliminar" }).click();
    const confirmDelete = page.getByRole("dialog", { name: `¿Eliminar ${PLANNING_TITLE}?` });
    await expect(confirmDelete.getByText("Ana Gómez deja de verla. No se puede deshacer desde la app.")).toBeVisible();
    await confirmDelete.getByRole("button", { name: "Eliminar" }).click();

    await expect(page.getByText("Planificación eliminada.")).toBeVisible();
    await expect(page.getByText(EMPTY_TEXT)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Ver todas/ })).toHaveCount(0);
  });

  test("a client sees the current planning in Mi perfil and the previous ones in the history", async ({
    page,
    baseURL,
  }) => {
    await setScenario(page.context(), baseURL!, "planning");
    await page.goto("/dashboard");

    const main = page.locator("main");
    await expect(main.getByText("Mi planificación", { exact: true })).toBeVisible();
    await expect(main.getByText("Actual", { exact: true })).toBeVisible();
    await expect(main.getByText(PLANNING_TITLE)).toBeVisible();
    await expect(main.getByText("Desde el 1 dic 2026")).toBeVisible();
    await expect(main.getByRole("button", { name: "Ver PDF ↗" })).toBeVisible();
    // The old "Reservar" card (one link per service) is gone from the profile. Other cards can still have a
    // "Reservar" link of their own, so what is checked is the card's three service links.
    for (const service of ["Performance", "Recovery", "Fisioterapia"]) {
      await expect(main.getByRole("link", { name: service, exact: true })).toHaveCount(0);
    }

    await main.getByRole("button", { name: "Ver anteriores (2) →" }).click();

    const history = page.getByRole("dialog", { name: "Mi planificación" });
    await expect(history.getByText("3 PDF · el más nuevo arriba")).toBeVisible();
    await expect(history.getByText(PLANNING_TITLE)).toBeVisible();
    await expect(history.getByText("Planificación del 6 oct 2026")).toBeVisible();
    await expect(history.getByText("Bloque 4 · Fuerza")).toBeVisible();
    // Only staff can delete, and the client does not see who uploaded it.
    await expect(history.getByRole("button", { name: /^Acciones de/ })).toHaveCount(0);
    await expect(history.getByText(/subido por/)).toHaveCount(0);

    await history.getByRole("button", { name: "Cerrar" }).click();
    await expect(history).toHaveCount(0);
  });
});
