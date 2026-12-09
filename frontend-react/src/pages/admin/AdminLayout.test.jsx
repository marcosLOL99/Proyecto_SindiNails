import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../test/panelAdmin.jsx";

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/clientes", () => HttpResponse.json([])),
  http.get("*/api/admin/trabajadores", () => HttpResponse.json([])),
  http.get("*/api/admin/agenda", () =>
    HttpResponse.json({ trabajadoras: [], turnos: [], ausencias: [], cierres: [], citas: [] }),
  ),
  http.get("*/api/admin/stats/citas-semanales", () => HttpResponse.json([])),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const menuDelPanel = () => screen.getByRole("navigation", { name: "Panel de administración" });

describe("Panel: estructura común", () => {
  it("tiene un solo contenido principal", async () => {
    abrirPanelAdmin("/admin");

    await screen.findByRole("heading", { level: 1 });
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  // Quien usa el teclado se salta el menú del panel.
  it("«Saltar al contenido» lleva al contenido de la página, sin el menú del panel", async () => {
    abrirPanelAdmin("/admin");

    const titulo = await screen.findByRole("heading", { level: 1 });
    const enlace = screen.getByRole("link", { name: "Saltar al contenido" });
    const destino = document.querySelector(enlace.getAttribute("href"));

    expect(destino).toContainElement(titulo);
    expect(within(destino).queryByRole("navigation")).not.toBeInTheDocument();
    expect(within(destino).queryByRole("link", { name: "Agenda" })).not.toBeInTheDocument();
    // Puede recibir el foco al seguir el enlace.
    expect(destino).toHaveAttribute("tabindex", "-1");
  });

  it("no lleva la cabecera ni el pie de la web: tiene los suyos", async () => {
    abrirPanelAdmin("/admin");

    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("navigation", { name: "Principal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reservar cita" })).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sindi Nails Beauty Studio" })).toBeInTheDocument();
  });
});

describe("Panel: menú", () => {
  it("lleva a cada sección del panel y marca en la que se está", async () => {
    abrirPanelAdmin("/admin/clientes");

    await screen.findByRole("heading", { level: 1 });
    const menu = menuDelPanel();
    const destinos = {
      Hoy: "/admin",
      Agenda: "/admin/agenda",
      Caja: "/admin/caja",
      Clientas: "/admin/clientes",
      Servicios: "/admin/servicios",
      Equipo: "/admin/equipo",
      Horarios: "/admin/horarios",
      Ausencias: "/admin/ausencias",
      Informes: "/admin/informes",
    };
    for (const [nombre, ruta] of Object.entries(destinos)) {
      expect(within(menu).getByRole("link", { name: nombre })).toHaveAttribute("href", ruta);
    }
    expect(within(menu).getByRole("link", { name: "Clientas" })).toHaveAttribute("aria-current", "page");
    expect(within(menu).getByRole("link", { name: "Hoy" })).not.toHaveAttribute("aria-current");
  });

  it("al pulsar una sección, la abre", async () => {
    const router = abrirPanelAdmin("/admin");
    const usuaria = userEvent.setup();

    await screen.findByRole("heading", { level: 1 });
    await usuaria.click(within(menuDelPanel()).getByRole("link", { name: "Agenda" }));

    expect(router.state.location.pathname).toBe("/admin/agenda");
    expect(within(menuDelPanel()).getByRole("link", { name: "Agenda" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("dice quién ha iniciado sesión y lleva a la web", async () => {
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("Sindi García")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver la web" })).toHaveAttribute("href", "/");
  });

  it("«Cerrar sesión» cierra la sesión y lleva al inicio de la web", async () => {
    const router = abrirPanelAdmin("/admin");
    const usuaria = userEvent.setup();

    await screen.findByText("Sindi García");
    await usuaria.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(localStorage.getItem("token")).toBeNull();
  });

  // En el móvil, la barra inferior solo tiene sitio para las secciones de cada día.
  it("«Más» abre el resto de secciones, la web y cerrar sesión", async () => {
    const router = abrirPanelAdmin("/admin");
    const usuaria = userEvent.setup();

    await screen.findByRole("heading", { level: 1 });
    await usuaria.click(screen.getByRole("button", { name: "Más" }));

    const menu = await screen.findByRole("menu");
    for (const nombre of ["Servicios", "Equipo", "Horarios", "Ausencias", "Informes", "Ver la web", "Cerrar sesión"]) {
      expect(within(menu).getByRole("menuitem", { name: nombre })).toBeInTheDocument();
    }

    await usuaria.click(within(menu).getByRole("menuitem", { name: "Equipo" }));
    expect(router.state.location.pathname).toBe("/admin/equipo");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
