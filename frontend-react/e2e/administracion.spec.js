// Flujo crítico del salón, en el ordenador: entrar al panel, dar una cita desde la agenda y cobrarla.
// Corre contra la web de verdad (Vite + backend + MySQL con los datos de ejemplo).
import { expect, test } from "@playwright/test";

const SERVICIO = "Manicura tradicional"; // 14 € en los datos de ejemplo.
const IMPORTE = "14,00 €";

// Mañana, salvo que caiga en domingo (el salón cierra): entonces, el lunes. Días en la hora del salón.
const diasHastaElProximoDiaDeTrabajo = () => {
  const manana = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const diaDeLaSemana = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Madrid" }).format(manana);
  return diaDeLaSemana === "Sun" ? 2 : 1;
};

test("la administración da una cita desde la agenda y la cobra", async ({ page }) => {
  await test.step("entra en la agenda con su cuenta", async () => {
    // Sin sesión, la agenda lleva al login, y al entrar vuelve a ella.
    await page.goto("/admin/agenda");
    await page.getByLabel("Email").fill("admin@sindinails.local");
    await page.getByLabel("Contraseña", { exact: true }).fill("sindinails");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Agenda" })).toBeVisible();
  });

  const deAna = page.getByRole("group", { name: "Ana" });
  let hora;
  await test.step("da a Laura una cita con Ana el próximo día de trabajo", async () => {
    for (let i = 0; i < diasHastaElProximoDiaDeTrabajo(); i++) {
      await page.getByRole("button", { name: "Día siguiente" }).click();
    }
    await deAna.getByRole("button", { name: /^Hueco libre de \d{2}:\d{2} a \d{2}:\d{2} con Ana$/ }).first().click();

    const dialogo = page.getByRole("dialog", { name: "Nueva cita" });
    await dialogo.getByLabel("Clienta").fill("Laura");
    await dialogo.getByRole("button", { name: /^Laura Pérez/ }).click();
    await dialogo.getByLabel("Servicio").click();
    await page.getByRole("option", { name: new RegExp(`^${SERVICIO},`) }).click();
    // La primera hora libre de Ana ese día (el hueco pulsado puede no empezar en una de ellas).
    await dialogo.getByLabel("Hora").click();
    const primeraHora = page.getByRole("option", { name: /^\d{2}:\d{2}$/ }).first();
    hora = await primeraHora.textContent();
    await primeraHora.click();
    await dialogo.getByRole("button", { name: `Reservar a las ${hora}` }).click();

    await expect(page.getByText("Cita reservada.")).toBeVisible();
    await expect(dialogo).toBeHidden();
  });

  await test.step("la cobra con tarjeta", async () => {
    await deAna.getByRole("button", { name: new RegExp(`^${hora} a \\d{2}:\\d{2}, Laura Pérez, ${SERVICIO}`) }).click();

    const detalle = page.getByRole("dialog", { name: "Laura Pérez" });
    await detalle.getByRole("button", { name: "Cobrar" }).click();
    await expect(detalle.getByLabel("Importe")).toHaveValue("14");
    // El radio está oculto (sr-only): se pulsa su etiqueta, que es lo que se ve.
    await detalle.getByText("Tarjeta", { exact: true }).click();
    await expect(detalle.getByRole("radio", { name: "Tarjeta" })).toBeChecked();
    await detalle.getByRole("button", { name: `Cobrar ${IMPORTE} con tarjeta` }).click();

    await expect(page.getByText("Cobrado: 14,00 € con tarjeta.")).toBeVisible();
  });

  await test.step("el cobro sale en la caja de hoy", async () => {
    await page.getByRole("navigation", { name: "Panel de administración" }).getByRole("link", { name: "Caja" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Caja" })).toBeVisible();
    // Los cobros van en el orden en que se cobraron: el último es este.
    const ultimoCobro = page.getByRole("list", { name: "Cobros" }).getByRole("listitem").last();
    await expect(ultimoCobro).toContainText("Laura Pérez");
    await expect(ultimoCobro).toContainText(`${SERVICIO}, con Ana`);
    await expect(ultimoCobro).toContainText(IMPORTE);
    await expect(ultimoCobro).toContainText("Tarjeta");
  });
});
