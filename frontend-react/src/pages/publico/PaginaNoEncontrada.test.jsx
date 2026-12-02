import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { AuthProvider } from "@/context/AuthContext";
import { rutas } from "@/router/AppRouter";

// Con las rutas reales de la aplicación y sin sesión (no hace ninguna petición).
const visitar = (ruta) => {
  const router = createMemoryRouter(rutas, { initialEntries: [ruta] });
  render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  return router;
};

describe("Página no encontrada", () => {
  it("en una dirección que no existe, lo dice y mantiene la cabecera", async () => {
    visitar("/esto-no-existe");

    expect(
      await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
  });

  it("también en una dirección que no existe dentro de otra", async () => {
    visitar("/servicios/algo/raro");

    expect(
      await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeInTheDocument();
  });

  it("ofrece volver al inicio", async () => {
    const usuaria = userEvent.setup();
    const router = visitar("/esto-no-existe");

    await usuaria.click(await screen.findByRole("link", { name: "Ir al inicio" }));

    expect(router.state.location.pathname).toBe("/");
  });
});
