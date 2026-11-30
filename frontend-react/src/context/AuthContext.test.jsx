import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { apiClient } from "../router/api.js";
import { clienta, renderizarApp, tokenDe } from "../test/autenticacion.jsx";

const server = setupServer(
  http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("USER") })),
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
  http.get("*/api/citas/mis-citas", () => new HttpResponse(null, { status: 401 })),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const avisosDeSesionExpirada = (espia) =>
  espia.mock.calls.filter(([mensaje]) => String(mensaje).includes("Sesión expirada"));

describe("AuthContext: sesión caducada", () => {
  it("un 401 cierra la sesión una sola vez, aunque la app se haya vuelto a renderizar muchas veces", async () => {
    const consola = vi.spyOn(console, "log").mockImplementation(() => {});
    // jsdom avisa de que no implementa la navegación de window.location.href.
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderizarApp("/login");

    // Iniciar sesión provoca varios renders del AuthProvider.
    const usuaria = userEvent.setup();
    await usuaria.type(await screen.findByLabelText("Email"), "laura@example.com");
    await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
    await usuaria.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();

    await expect(apiClient.get("/citas/mis-citas")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(avisosDeSesionExpirada(consola)).toHaveLength(1);
    expect(localStorage.getItem("token")).toBeNull();
  });
});
