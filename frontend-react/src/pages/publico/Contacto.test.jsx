import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { datosDelSalon } from "@/lib/datosDelSalon";
import Contacto from "./Contacto.jsx";

const abrirContacto = () =>
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/contacto", element: <Contacto /> }], {
        initialEntries: ["/contacto"],
      })}
    />,
  );

describe("Contacto", () => {
  it("muestra la dirección y el horario del salón", () => {
    abrirContacto();

    expect(screen.getByRole("heading", { level: 1, name: "Contacto" })).toBeInTheDocument();
    expect(screen.getByText(datosDelSalon.direccion)).toBeInTheDocument();
    const horario = screen.getByRole("region", { name: "Horario" });
    datosDelSalon.horario.forEach(({ dias, horas }) => {
      expect(within(horario).getByText(dias)).toBeInTheDocument();
      expect(within(horario).getByText(horas)).toBeInTheDocument();
    });
  });

  it("el teléfono, el email e Instagram se pueden usar desde la página", () => {
    abrirContacto();

    expect(screen.getByRole("link", { name: datosDelSalon.telefono.texto })).toHaveAttribute(
      "href",
      datosDelSalon.telefono.enlace,
    );
    expect(screen.getByRole("link", { name: datosDelSalon.email })).toHaveAttribute(
      "href",
      `mailto:${datosDelSalon.email}`,
    );
    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      datosDelSalon.instagram,
    );
  });

  it("'Cómo llegar' abre la ruta hasta el salón en Google Maps", () => {
    abrirContacto();

    const comoLlegar = screen.getByRole("link", { name: "Cómo llegar" });
    const url = new URL(comoLlegar.getAttribute("href"));
    expect(url.origin).toBe("https://www.google.com");
    expect(url.searchParams.get("destination")).toBe(datosDelSalon.direccion);
  });

  it("el botón de reservar lleva a servicios", () => {
    abrirContacto();

    expect(screen.getByRole("link", { name: "Reservar cita" })).toHaveAttribute("href", "/servicios");
  });

  it("el mapa de Google no se carga hasta que se pide, y entonces recibe el foco", async () => {
    abrirContacto();

    expect(screen.queryByTitle("Mapa de Sindi Nails en Gondomar")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /estudio/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Ver el mapa" }));

    const mapa = screen.getByTitle("Mapa de Sindi Nails en Gondomar");
    expect(mapa.getAttribute("src")).toMatch(/^https:\/\/www\.google\.com\/maps\/embed/);
    expect(mapa).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Ver el mapa" })).not.toBeInTheDocument();
  });
});
