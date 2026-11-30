import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import Home from "./Home.jsx";

const servicio = (id, nombre, precio, duracionEnMinutos) => ({
  id,
  nombre,
  descripcion: `Descripción de ${nombre}.`,
  precio,
  duracionEnMinutos,
  tipoServicio: { id: 1, nombre: "Manos" },
});

const cincoServicios = [
  servicio(1, "Semipermanente", 20, 45),
  servicio(2, "Uñas de gel", 35.5, 90),
  servicio(3, "Pedicura completa", 30, 60),
  servicio(4, "Manicura exprés", 12, 30),
  servicio(5, "Retirada", 8, 15),
];

const server = setupServer(http.get("*/api/servicios", () => HttpResponse.json(cincoServicios)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const abrirInicio = () =>
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/", element: <Home /> }], { initialEntries: ["/"] })}
    />,
  );

describe("Inicio", () => {
  it("muestra los cuatro primeros servicios con su foto, descripción, precio y duración", async () => {
    abrirInicio();

    expect(await screen.findByRole("img", { name: "Semipermanente" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Manicura exprés" })).toBeInTheDocument();
    expect(screen.queryByText("Retirada")).not.toBeInTheDocument();
    expect(screen.getByText("Descripción de Uñas de gel.")).toBeInTheDocument();
    expect(screen.getByText("35.5€")).toBeInTheDocument();
    expect(screen.getByText("90 min")).toBeInTheDocument();
  });

  it("los botones de reservar y ver tratamientos llevan a servicios", async () => {
    abrirInicio();

    expect(await screen.findByRole("link", { name: "Reservar Cita" })).toHaveAttribute(
      "href",
      "/servicios",
    );
    expect(screen.getByRole("link", { name: "Ver Tratamientos" })).toHaveAttribute(
      "href",
      "/servicios",
    );
  });

  it("si no se pueden cargar los servicios, lo dice", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/servicios", () => new HttpResponse(null, { status: 500 })));
    abrirInicio();

    expect(
      await screen.findByText("No se pudieron cargar los servicios. ¿El backend está funcionando?"),
    ).toBeInTheDocument();
  });

  // CARACTERIZACIÓN: también acepta una respuesta paginada ({ content: [...] }), aunque el
  // backend devuelve siempre una lista; y cualquier otra cosa se trata como formato incorrecto.
  it("caracteriza: acepta una respuesta paginada", async () => {
    server.use(
      http.get("*/api/servicios", () => HttpResponse.json({ content: cincoServicios.slice(0, 1) })),
    );
    abrirInicio();

    expect(await screen.findByRole("img", { name: "Semipermanente" })).toBeInTheDocument();
  });

  it("caracteriza: una respuesta que no es una lista es un formato incorrecto", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/servicios", () => HttpResponse.json({ nada: true })));
    abrirInicio();

    expect(
      await screen.findByText("El formato de los datos de servicios es incorrecto."),
    ).toBeInTheDocument();
  });
});
