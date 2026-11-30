import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp } from "../test/autenticacion.jsx";

const server = setupServer(http.get("*/api/users/me", () => HttpResponse.json(clienta)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe("ProtectedRoute (área de clienta)", () => {
  it("sin sesión iniciada, redirige al login en vez de mostrar la página privada", async () => {
    renderizarApp("/dashboard");

    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi panel" })).not.toBeInTheDocument();
  });

  it("con sesión iniciada, muestra la página privada", async () => {
    iniciarSesionComo("USER");
    renderizarApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Hola, Laura/ })).toBeInTheDocument();
  });

  // CARACTERIZACIÓN — SOSPECHOSO: basta con que haya un token guardado. Si /users/me falla
  // con un error que no es 401, la sesión sigue "iniciada" sin datos de la usuaria (el
  // saludo queda en "Hola, "). Se revisa con AuthContext en los pasos 5.2 y 5.3.
  it("caracteriza: con token y /users/me caído (500), sigue mostrando la página privada sin datos de la usuaria", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/users/me", () => new HttpResponse(null, { status: 500 })));
    iniciarSesionComo("USER");
    renderizarApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Hola," })).toBeInTheDocument();
  });
});
