import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp } from "../../test/autenticacion.jsx";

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

const filaDe = async (nombreServicio) =>
  (await screen.findByRole("heading", { name: nombreServicio })).parentElement.parentElement;

describe("Servicios", () => {
  it("muestra los servicios agrupados por tipo, con precio y duración", async () => {
    renderizarApp("/servicios");

    expect(await screen.findByRole("heading", { level: 2, name: "Manos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Pies" })).toBeInTheDocument();
    expect(screen.getByText("Esmalte que dura tres semanas.")).toBeInTheDocument();

    const fila = await filaDe("Semipermanente");
    expect(within(fila).getByText("20€")).toBeInTheDocument();
    expect(within(fila).getByText("45 min.")).toBeInTheDocument();
    expect(within(await filaDe("Pedicura completa")).getByText("30.5€")).toBeInTheDocument();
  });

  it("un tipo sin servicios no aparece en la lista, pero sí en los botones de tipos", async () => {
    renderizarApp("/servicios");

    expect(await screen.findByRole("heading", { level: 2, name: "Manos" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Pestañas" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pestañas" })).toBeInTheDocument();
  });

  it("sin sesión, reservar lleva al login", async () => {
    const router = renderizarApp("/servicios");

    await userEvent.click(within(await filaDe("Semipermanente")).getByRole("button", { name: "Reservar" }));

    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
  });

  it("con sesión, reservar lleva a la reserva de ese servicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/servicios");

    await userEvent.click(within(await filaDe("Semipermanente")).getByRole("button", { name: "Reservar" }));

    expect(await screen.findByRole("button", { name: /Volver a Servicios/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/reservar/10");
  });

  it("si no se pueden cargar, muestra un mensaje de error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/servicios", () => new HttpResponse(null, { status: 500 })));
    renderizarApp("/servicios");

    expect(
      await screen.findByText("No se pudieron cargar los servicios. Por favor, inténtalo más tarde."),
    ).toBeInTheDocument();
  });
});
