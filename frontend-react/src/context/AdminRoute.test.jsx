import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import {
  administradora,
  clienta,
  iniciarSesionComo,
  renderizarApp,
  tokenDe,
} from "../test/autenticacion.jsx";

let usuariaActual;

const server = setupServer(http.get("*/api/users/me", () => HttpResponse.json(usuariaActual)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  usuariaActual = undefined;
});
afterAll(() => server.close());

describe("AdminRoute (panel de administración)", () => {
  it("sin sesión iniciada, lleva al login", async () => {
    const router = renderizarApp("/admin");

    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(
      screen.queryByRole("heading", { name: "Panel de administración" }),
    ).not.toBeInTheDocument();
  });

  // Por ejemplo, si a la administradora le caduca la sesión mientras gestiona las citas.
  it("tras iniciar sesión, vuelve a la página del panel que se pedía y no al panel de clienta", async () => {
    server.use(http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("ADMIN") })));
    const router = renderizarApp("/admin/agenda?dia=2030-01-14");
    const usuaria = userEvent.setup();

    await usuaria.type(await screen.findByLabelText("Email"), "sindi@example.com");
    usuariaActual = administradora;
    await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
    await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(
      await screen.findByRole("heading", { name: "Panel de administración" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/agenda");
    expect(router.state.location.search).toBe("?dia=2030-01-14");
  });

  it("una clienta no entra: la lleva al inicio", async () => {
    usuariaActual = clienta;
    iniciarSesionComo("USER");
    renderizarApp("/admin");

    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Panel de administración" }),
    ).not.toBeInTheDocument();
  });

  it("mientras comprueba la sesión, avisa de que está cargando y aún no enseña el panel", async () => {
    let responder;
    server.use(
      http.get("*/api/users/me", async () => {
        await new Promise((resolver) => (responder = resolver));
        return HttpResponse.json(administradora);
      }),
    );
    iniciarSesionComo("ADMIN");
    renderizarApp("/admin");

    expect(await screen.findByRole("status")).toHaveTextContent("Comprobando tu sesión…");
    expect(
      screen.queryByRole("heading", { name: "Panel de administración" }),
    ).not.toBeInTheDocument();

    responder();
    expect(
      await screen.findByRole("heading", { name: "Panel de administración" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("la administradora entra en el panel", async () => {
    usuariaActual = administradora;
    iniciarSesionComo("ADMIN");
    renderizarApp("/admin");

    expect(
      await screen.findByRole("heading", { name: "Panel de administración" }),
    ).toBeInTheDocument();
  });

  // El panel tiene su propio menú (AdminLayout.test.jsx); en la web, el de la cabecera lleva a él.
  it("en la web, la administradora ve el enlace al panel de administración en su menú", async () => {
    usuariaActual = administradora;
    iniciarSesionComo("ADMIN");
    const usuaria = userEvent.setup();
    renderizarApp("/");

    await usuaria.click(await screen.findByRole("button", { name: /Hola, Sindi/ }));
    expect(await screen.findByRole("menuitem", { name: "Panel de administración" })).toBeInTheDocument();
  });

  it("la clienta no ve el enlace al panel de administración en su menú", async () => {
    usuariaActual = clienta;
    iniciarSesionComo("USER");
    const usuaria = userEvent.setup();
    renderizarApp("/dashboard");

    await usuaria.click(await screen.findByRole("button", { name: /Hola, Laura/ }));
    expect(await screen.findByRole("menuitem", { name: "Mi panel" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Panel de administración" })).not.toBeInTheDocument();
  });
});
