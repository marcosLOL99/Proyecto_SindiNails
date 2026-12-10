// Flujo crítico de la clienta, en el móvil: crear la cuenta, volver a entrar y reservar una cita.
// Corre contra la web de verdad (Vite + backend + MySQL con los datos de ejemplo).
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

// Un servicio de pedicura: en los datos de ejemplo solo lo hace Sindi (sale elegida sola).
const SERVICIO = "Pedicura tradicional";

const abrirMenu = (page) => page.getByRole("button", { name: "Abrir menú" }).click();
const menu = (page) => page.getByRole("navigation", { name: "Menú" });

test("una clienta nueva se registra, vuelve a entrar y reserva una cita", async ({ page }) => {
  const email = `clienta-${randomUUID()}@sindinails.test`;
  const contrasena = "una contraseña de prueba";

  await test.step("crea su cuenta", async () => {
    await page.goto("/registro");
    await page.getByLabel("Nombre").fill("Clara");
    await page.getByLabel("Apellidos").fill("Prueba");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Teléfono").fill("600123456");
    await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
    await page.getByLabel("Repite la contraseña", { exact: true }).fill(contrasena);
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Hola, Clara" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Tu próxima cita" }).getByText("Todavía no tienes citas"),
    ).toBeVisible();
  });

  await test.step("cierra la sesión", async () => {
    await abrirMenu(page);
    await menu(page).getByRole("button", { name: "Cerrar sesión" }).click();

    await abrirMenu(page);
    await expect(menu(page).getByRole("link", { name: "Iniciar sesión" })).toBeVisible();
  });

  await test.step("vuelve a entrar con su email y su contraseña", async () => {
    await menu(page).getByRole("link", { name: "Iniciar sesión" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Hola, Clara" })).toBeVisible();
  });

  let hora;
  await test.step("reserva el primer hueco libre", async () => {
    await abrirMenu(page);
    await menu(page).getByRole("link", { name: "Servicios" }).click();

    // Los días sin huecos se tachan cuando llegan del backend: hasta entonces no se elige ninguno.
    const diasCargados = page.waitForResponse(
      (respuesta) => new URL(respuesta.url()).pathname === "/api/citas/dias-no-disponibles",
    );
    await page.getByRole("button", { name: `Reservar ${SERVICIO}` }).click();
    await expect(page.getByRole("heading", { level: 1, name: SERVICIO })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sindi", pressed: true })).toBeVisible();
    await diasCargados;
    await expect(page.getByText("Comprobando los días libres…")).toBeHidden();

    // Los días del calendario se llaman "jueves, 10 de diciembre de 2026" (o "Hoy, …").
    await page
      .getByRole("button", { name: /\d{1,2} de \p{L}+ de \d{4}$/u, disabled: false })
      .first()
      .click();
    const primeraHora = page
      .getByRole("region", { name: "¿A qué hora?" })
      .getByRole("button", { name: /^\d{2}:\d{2}$/ })
      .first();
    hora = await primeraHora.textContent();
    await primeraHora.click();
    await page.getByRole("button", { name: `Reservar a las ${hora}` }).click();

    await expect(page.getByRole("heading", { name: "Tu cita está reservada" })).toBeVisible();
    await expect(page.getByText(`${SERVICIO} con Sindi`)).toBeVisible();
  });

  await test.step("la ve entre sus citas", async () => {
    await page.getByRole("link", { name: "Ver mis citas" }).click();

    const proximaCita = page.getByRole("region", { name: "Tu próxima cita" });
    await expect(proximaCita.getByText(hora, { exact: true })).toBeVisible();
    await expect(proximaCita.getByText(SERVICIO, { exact: true })).toBeVisible();
    await expect(proximaCita.getByText(/^con Sindi, hasta las \d{2}:\d{2}$/)).toBeVisible();
  });
});
