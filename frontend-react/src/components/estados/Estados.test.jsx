import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Cargando, EstadoError, EstadoVacio } from "./Estados.jsx";

describe("Cargando", () => {
  it("anuncia lo que se está cargando", () => {
    render(<Cargando>Cargando tus citas…</Cargando>);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando tus citas…");
  });
});

describe("EstadoVacio", () => {
  it("dice qué falta y ofrece la acción para remediarlo", () => {
    render(
      <EstadoVacio titulo="Aún no tienes citas" accion={<a href="/servicios">Reservar cita</a>}>
        Elige un servicio para reservar la primera.
      </EstadoVacio>,
    );

    expect(screen.getByText("Aún no tienes citas")).toBeInTheDocument();
    expect(screen.getByText("Elige un servicio para reservar la primera.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reservar cita" })).toBeInTheDocument();
  });
});

describe("EstadoError", () => {
  it("avisa del error", () => {
    render(<EstadoError>No se pudieron cargar los servicios.</EstadoError>);

    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar los servicios.");
  });

  it("sin forma de reintentar, no ofrece el botón", () => {
    render(<EstadoError>No se pudieron cargar los servicios.</EstadoError>);

    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("con forma de reintentar, el botón la usa", async () => {
    const reintentar = vi.fn();
    render(<EstadoError onReintentar={reintentar}>No se pudieron cargar los servicios.</EstadoError>);

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(reintentar).toHaveBeenCalledTimes(1);
  });
});
