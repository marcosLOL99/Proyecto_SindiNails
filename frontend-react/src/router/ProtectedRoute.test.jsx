import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp, tokenDe } from "../test/autenticacion.jsx";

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

    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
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
    expect(screen.queryByRole("link", { name: "Iniciar sesión" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).not.toBeNull();
  });

  describe("al volver tras iniciar sesión", () => {
    // La página privada de prueba es la reserva de un servicio, que no es el panel.
    const conLaReserva = () =>
      server.use(
        http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("USER") })),
        http.post("*/api/auth/register", () => HttpResponse.json({ token: tokenDe("USER") })),
        http.get("*/api/servicios/:id", () =>
          HttpResponse.json({ id: 10, nombre: "Semipermanente", precio: 20, duracionEnMinutos: 45 }),
        ),
        http.get("*/api/trabajadores", () => HttpResponse.json([])),
      );

    it("tras iniciar sesión, lleva a la página privada que se pedía y no al panel", async () => {
      conLaReserva();
      const router = renderizarApp("/reservar/10");
      const usuaria = userEvent.setup();

      await usuaria.type(await screen.findByLabelText("Email"), "laura@example.com");
      await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
      await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));

      expect(await screen.findByRole("button", { name: /Volver a Servicios/ })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/reservar/10");
    });

    it("si no tiene cuenta y se registra desde el login, también vuelve a la página que se pedía", async () => {
      conLaReserva();
      const router = renderizarApp("/reservar/10");
      const usuaria = userEvent.setup();

      await usuaria.click(await screen.findByRole("link", { name: "Regístrate" }));
      await usuaria.type(await screen.findByLabelText("Nombre"), "Laura");
      await usuaria.type(screen.getByLabelText("Apellidos"), "Pérez");
      await usuaria.type(screen.getByLabelText("Email"), "laura@example.com");
      await usuaria.type(screen.getByLabelText("Teléfono"), "600111222");
      await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
      await usuaria.type(screen.getByLabelText("Repite la contraseña"), "secreta123");
      await usuaria.click(screen.getByRole("button", { name: "Crear cuenta" }));

      expect(await screen.findByRole("button", { name: /Volver a Servicios/ })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/reservar/10");
    });

    it("si va y vuelve entre el login y el registro, no pierde la página que se pedía", async () => {
      conLaReserva();
      const router = renderizarApp("/reservar/10");
      const usuaria = userEvent.setup();

      await usuaria.click(await screen.findByRole("link", { name: "Regístrate" }));
      await usuaria.click(await screen.findByRole("link", { name: "Inicia sesión" }));
      await usuaria.type(await screen.findByLabelText("Email"), "laura@example.com");
      await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
      await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));

      expect(await screen.findByRole("button", { name: /Volver a Servicios/ })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/reservar/10");
    });
  });
});
