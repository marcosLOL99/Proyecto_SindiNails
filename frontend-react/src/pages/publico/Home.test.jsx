import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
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

const seccion = (nombre) => screen.getByRole("region", { name: nombre });

describe("Inicio", () => {
  it("la sección de la visita lleva a contacto con un enlace que lo dice", async () => {
    abrirInicio();

    const visita = seccion("Te esperamos en Gondomar");
    expect(within(visita).getByRole("link", { name: "Contacto" })).toHaveAttribute("href", "/contacto");
    expect(within(visita).queryByRole("link", { name: "Cómo llegar" })).not.toBeInTheDocument();
  });

  it("muestra los cuatro primeros servicios con su descripción, precio y duración", async () => {
    abrirInicio();

    expect(await screen.findByText("Semipermanente")).toBeInTheDocument();
    const destacados = seccion("Nuestros tratamientos");
    expect(within(destacados).getAllByRole("listitem")).toHaveLength(4);
    expect(within(destacados).getByText("Manicura exprés")).toBeInTheDocument();
    expect(within(destacados).queryByText("Retirada")).not.toBeInTheDocument();
    expect(within(destacados).getByText("Descripción de Uñas de gel.")).toBeInTheDocument();
    expect(within(destacados).getByText("35,50 €")).toBeInTheDocument();
    expect(within(destacados).getByText("90 min")).toBeInTheDocument();
  });

  it("mientras llegan los servicios, dice que los está cargando", async () => {
    abrirInicio();

    expect(screen.getByRole("status")).toHaveTextContent("Cargando los tratamientos…");
    expect(await screen.findByText("Semipermanente")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("los botones de reservar y de ver todos los servicios llevan a servicios", async () => {
    abrirInicio();

    const reservar = await screen.findAllByRole("link", { name: "Reservar cita" });
    expect(reservar.length).toBeGreaterThan(0);
    reservar.forEach((enlace) => expect(enlace).toHaveAttribute("href", "/servicios"));
    expect(screen.getByRole("link", { name: "Ver todos los servicios" })).toHaveAttribute(
      "href",
      "/servicios",
    );
  });

  it("enseña fotos de los últimos trabajos y lleva al perfil de Instagram", async () => {
    abrirInicio();
    await screen.findByText("Semipermanente");

    const instagram = seccion("Lo último en Instagram");
    expect(within(instagram).getAllByRole("img").length).toBeGreaterThan(0);
    within(instagram)
      .getAllByRole("img")
      .forEach((foto) => expect(foto).toHaveAccessibleName());
    const perfil = within(instagram).getByRole("link", { name: "Ver más en Instagram" });
    expect(perfil.getAttribute("href")).toMatch(/^https:\/\/www\.instagram\.com\//);
  });

  it("muestra las opiniones de las clientas con su nombre", async () => {
    abrirInicio();
    await screen.findByText("Semipermanente");

    const opiniones = seccion("Lo que dicen nuestras clientas");
    expect(within(opiniones).getByText("Eva González")).toBeInTheDocument();
  });

  it("si todavía no hay servicios, lo dice en vez de enseñar una lista vacía", async () => {
    server.use(http.get("*/api/servicios", () => HttpResponse.json([])));
    abrirInicio();

    expect(await screen.findByText("Pronto tendrás aquí nuestros tratamientos")).toBeInTheDocument();
    expect(within(seccion("Nuestros tratamientos")).queryByRole("list")).not.toBeInTheDocument();
  });

  it("si no se pueden cargar los servicios, lo dice", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/servicios", () => new HttpResponse(null, { status: 500 })));
    abrirInicio();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudieron cargar los servicios. ¿El backend está funcionando?",
    );
  });

  // CARACTERIZACIÓN: también acepta una respuesta paginada ({ content: [...] }), aunque el
  // backend devuelve siempre una lista; y cualquier otra cosa se trata como formato incorrecto.
  it("caracteriza: acepta una respuesta paginada", async () => {
    server.use(
      http.get("*/api/servicios", () => HttpResponse.json({ content: cincoServicios.slice(0, 1) })),
    );
    abrirInicio();

    expect(await screen.findByText("Semipermanente")).toBeInTheDocument();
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
