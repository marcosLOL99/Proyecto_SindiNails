import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { AuthProvider } from "@/context/AuthContext";
import { rutas } from "@/router/AppRouter";

// Como si el archivo de la página no se pudiera descargar (sin conexión, o la web ha cambiado y ya no existe).
vi.mock("@/pages/publico/Contacto.jsx", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

describe("si una página no se puede descargar", () => {
  it("lo dice en español, mantiene la cabecera y ofrece volver a intentarlo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createMemoryRouter(rutas, { initialEntries: ["/contacto?desde=menu"] });
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "No se ha podido cargar la página" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    // Un enlace normal: vuelve a cargar la web entera, también la página que faltaba.
    expect(screen.getByRole("link", { name: "Volver a intentarlo" })).toHaveAttribute(
      "href",
      "/contacto?desde=menu",
    );
  });
});
