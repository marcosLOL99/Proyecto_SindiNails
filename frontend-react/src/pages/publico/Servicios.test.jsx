import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp, tokenDe } from "../../test/autenticacion.jsx";

const manos = { id: 1, nombre: "Manos" };
const pies = { id: 2, nombre: "Pies" };
const pestanas = { id: 3, nombre: "Pestañas" };

const semipermanente = {
  id: 10,
  nombre: "Semipermanente",
  descripcion: "Esmalte que dura tres semanas.",
  precio: 20,
  duracionEnMinutos: 45,
  tipoServicio: manos,
};
const pedicura = {
  id: 11,
  nombre: "Pedicura completa",
  descripcion: "Pies como nuevos.",
  precio: 30.5,
  duracionEnMinutos: 60,
  tipoServicio: pies,
};

const server = setupServer(
  http.get("*/api/servicios", () => HttpResponse.json([semipermanente, pedicura])),
  http.get("*/api/tiposervicios", () => HttpResponse.json([manos, pies, pestanas])),
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
  // Lo que pide la página de reserva al llegar a ella.
  http.get("*/api/servicios/:id", () => HttpResponse.json(semipermanente)),
  http.get("*/api/trabajadores", () => HttpResponse.json([])),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

// Cada servicio es un elemento de la lista con el nombre del servicio.
const servicio = (nombre) => screen.findByRole("listitem", { name: nombre });

describe("Servicios", () => {
  it("muestra los servicios agrupados por tipo, con precio y duración", async () => {
    renderizarApp("/servicios");

    expect(await screen.findByRole("heading", { level: 2, name: "Manos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Pies" })).toBeInTheDocument();

    const fila = await servicio("Semipermanente");
    expect(within(fila).getByText("Esmalte que dura tres semanas.")).toBeInTheDocument();
    expect(within(fila).getByText("20 €")).toBeInTheDocument();
    expect(within(fila).getByText("45 min")).toBeInTheDocument();
    expect(within(await servicio("Pedicura completa")).getByText("30,50 €")).toBeInTheDocument();
  });

  it("los enlaces de tipos llevan a la sección de cada tipo", async () => {
    renderizarApp("/servicios");

    const tipos = await screen.findByRole("navigation", { name: "Tipos de servicio" });
    expect(within(tipos).getByRole("link", { name: "Manos" })).toHaveAttribute("href", "#manos");
    expect(within(tipos).getByRole("link", { name: "Pies" })).toHaveAttribute("href", "#pies");
    expect(document.getElementById("manos")).toContainElement(
      screen.getByRole("heading", { level: 2, name: "Manos" }),
    );
  });

  it("al entrar con el ancla de un tipo en la dirección, baja a ese tipo cuando se cargan los servicios", async () => {
    // jsdom no implementa scrollIntoView: se espía para saber a qué elemento se baja.
    const bajarA = vi.fn();
    Element.prototype.scrollIntoView = bajarA;
    renderizarApp("/servicios#pies");

    const pies = await screen.findByRole("heading", { level: 2, name: "Pies" });
    // Se baja en un efecto, justo después de pintar los servicios.
    await waitFor(() => expect(bajarA).toHaveBeenCalledTimes(1));
    expect(bajarA.mock.contexts[0]).toContainElement(pies);
    delete Element.prototype.scrollIntoView;
  });

  it("con un ancla mal escrita en la dirección, la página se muestra igual y no baja a ningún sitio", async () => {
    const bajarA = vi.fn();
    Element.prototype.scrollIntoView = bajarA;
    renderizarApp("/servicios#100%");

    expect(await screen.findByRole("heading", { level: 2, name: "Pies" })).toBeInTheDocument();
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.getByRole("heading", { level: 2, name: "Manos" })).toBeInTheDocument();
    expect(bajarA).not.toHaveBeenCalled();
    delete Element.prototype.scrollIntoView;
  });

  it("el ancla de cada tipo quita acentos y signos: «¡Uñas & pestañas!» → #unas-pestanas", async () => {
    const unasYPestanas = { id: 4, nombre: "¡Uñas & pestañas!" };
    server.use(
      http.get("*/api/tiposervicios", () => HttpResponse.json([manos, unasYPestanas])),
      http.get("*/api/servicios", () =>
        HttpResponse.json([semipermanente, { ...pedicura, id: 12, tipoServicio: unasYPestanas }]),
      ),
    );
    renderizarApp("/servicios");

    const tipos = await screen.findByRole("navigation", { name: "Tipos de servicio" });
    expect(within(tipos).getByRole("link", { name: "¡Uñas & pestañas!" })).toHaveAttribute("href", "#unas-pestanas");
  });

  it("cada enlace de tipos lleva a su propio tipo, aunque dos nombres solo difieran en acentos o signos o uno no tenga letras", async () => {
    const unas = { id: 4, nombre: "Uñas" };
    const unasSinTilde = { id: 5, nombre: "¡Unas!" };
    const soloSignos = { id: 6, nombre: "✦" };
    server.use(
      http.get("*/api/tiposervicios", () => HttpResponse.json([unas, unasSinTilde, soloSignos])),
      http.get("*/api/servicios", () =>
        HttpResponse.json([
          { ...semipermanente, id: 20, tipoServicio: unas },
          { ...semipermanente, id: 21, nombre: "Semipermanente francesa", tipoServicio: unasSinTilde },
          { ...pedicura, id: 22, tipoServicio: soloSignos },
        ]),
      ),
    );
    renderizarApp("/servicios");

    const tipos = await screen.findByRole("navigation", { name: "Tipos de servicio" });
    for (const nombre of ["Uñas", "¡Unas!", "✦"]) {
      const ancla = within(tipos).getByRole("link", { name: nombre }).getAttribute("href");
      // El ancla lleva a la sección de ese tipo (la que se llama como él), y a ninguna otra.
      expect(ancla).toMatch(/^#[a-z0-9-]+$/);
      expect(document.getElementById(ancla.slice(1))).toBe(screen.getByRole("region", { name: nombre }));
    }
  });

  it("ningún ancla coincide con otro id de la página (el contenido, el menú, los títulos o los servicios)", async () => {
    const nombres = ["Contenido", "Menú móvil", "✦", "★", "Tipo 1", "Servicio 20"];
    const tiposRaros = nombres.map((nombre, i) => ({ id: i + 1, nombre }));
    server.use(
      http.get("*/api/tiposervicios", () => HttpResponse.json(tiposRaros)),
      http.get("*/api/servicios", () =>
        HttpResponse.json(
          tiposRaros.map((tipo, i) => ({ ...semipermanente, id: 20 + i, nombre: `Servicio ${i}`, tipoServicio: tipo })),
        ),
      ),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/servicios");

    const tipos = await screen.findByRole("navigation", { name: "Tipos de servicio" });
    // Con el menú del móvil abierto, que también tiene su id.
    await usuaria.click(screen.getByRole("button", { name: "Abrir menú" }));
    const ids = [...document.querySelectorAll("[id]")].map((elemento) => elemento.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const nombre of nombres) {
      const ancla = within(tipos).getByRole("link", { name: nombre }).getAttribute("href");
      expect(document.getElementById(ancla.slice(1))).toBe(screen.getByRole("region", { name: nombre }));
    }
  });

  it("con un ancla que no es de ningún tipo, la página se muestra igual", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderizarApp("/servicios#no-existe");

    expect(await screen.findByRole("heading", { level: 2, name: "Pies" })).toBeInTheDocument();
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.getByRole("heading", { level: 2, name: "Manos" })).toBeInTheDocument();
    delete Element.prototype.scrollIntoView;
  });

  it("un tipo sin servicios no aparece ni en la lista ni en los enlaces de tipos", async () => {
    renderizarApp("/servicios");

    const tipos = await screen.findByRole("navigation", { name: "Tipos de servicio" });
    expect(within(tipos).queryByRole("link", { name: "Pestañas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Pestañas" })).not.toBeInTheDocument();
  });

  it("cada botón de reservar dice de qué servicio es", async () => {
    renderizarApp("/servicios");

    const fila = await servicio("Pedicura completa");
    expect(within(fila).getByRole("button", { name: "Reservar Pedicura completa" })).toBeInTheDocument();
  });

  it("sin sesión, reservar lleva al login y, al iniciar sesión, a la reserva de ese servicio", async () => {
    server.use(
      http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("USER") })),
    );
    const router = renderizarApp("/servicios");
    const usuaria = userEvent.setup();

    await usuaria.click(await screen.findByRole("button", { name: "Reservar Semipermanente" }));
    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");

    await usuaria.type(screen.getByLabelText("Email"), "laura@example.com");
    await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
    await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByRole("heading", { name: "¿Con quién?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/reservar/10");
  });

  it("con sesión, reservar lleva a la reserva de ese servicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/servicios");

    await userEvent.click(await screen.findByRole("button", { name: "Reservar Semipermanente" }));

    expect(await screen.findByRole("heading", { name: "¿Con quién?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/reservar/10");
  });

  it("mientras llegan los servicios, dice que los está cargando", async () => {
    renderizarApp("/servicios");

    expect(await screen.findByRole("status")).toHaveTextContent("Cargando los servicios…");
    expect(await servicio("Semipermanente")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("si todavía no hay servicios, lo dice", async () => {
    server.use(http.get("*/api/servicios", () => HttpResponse.json([])));
    renderizarApp("/servicios");

    expect(await screen.findByText("Todavía no hay servicios para reservar")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Tipos de servicio" })).not.toBeInTheDocument();
  });

  it("si no se pueden cargar, muestra un mensaje de error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/servicios", () => new HttpResponse(null, { status: 500 })));
    renderizarApp("/servicios");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudieron cargar los servicios. Por favor, inténtalo más tarde.",
    );
  });
});
