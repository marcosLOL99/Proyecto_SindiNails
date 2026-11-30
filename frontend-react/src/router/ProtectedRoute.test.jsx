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

  // Un error del servidor no significa que el token no valga: la sesión se mantiene,
  // aunque falten los datos de la usuaria. Solo un 401 la cierra (AuthContext.test.jsx).
  it("con sesión y /users/me caído (500), mantiene la sesión y la página privada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/users/me", () => new HttpResponse(null, { status: 500 })));
    iniciarSesionComo("USER");
    renderizarApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^Hola/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Iniciar Sesión" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).not.toBeNull();
  });
});
