import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp } from "../test/autenticacion.jsx";

const server = setupServer(http.get("*/api/users/me", () => HttpResponse.json(clienta)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const cerrarSesion = async () => {
  const usuaria = userEvent.setup();
  await usuaria.click(await screen.findByRole("button", { name: /Hola, Laura/ }));
  await usuaria.click(await screen.findByRole("menuitem", { name: "Cerrar Sesión" }));
};

describe("Navbar: sesión", () => {
  it("sin sesión, ofrece iniciar sesión y registrarse", async () => {
    renderizarApp("/");

    expect(await screen.findByRole("link", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Registrarse" })).toBeInTheDocument();
  });

  it("al cerrar sesión desde una página pública, borra la sesión y lleva al inicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/");

    await cerrarSesion();

    expect(await screen.findByRole("link", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();

    await router.navigate("/dashboard");
    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi panel" })).not.toBeInTheDocument();
  });

  // CARACTERIZACIÓN — SOSPECHOSO: handleLogout navega a "/", pero al perder la sesión
  // ProtectedRoute redirige antes al login, y ahí se queda.
  it("caracteriza: al cerrar sesión desde el área privada, acaba en el login en vez de en el inicio", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/dashboard");

    await cerrarSesion();

    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(screen.queryByRole("heading", { name: "Inicio" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });
});
