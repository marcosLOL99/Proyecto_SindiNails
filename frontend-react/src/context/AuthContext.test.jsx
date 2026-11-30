import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { apiClient } from "../router/api.js";
import { clienta, iniciarSesionComo, renderizarApp, tokenDe } from "../test/autenticacion.jsx";

const AVISO = "Tu sesión ha caducado. Inicia sesión de nuevo.";

const tokenCaducado = () =>
  http.get("*/api/users/me", () => new HttpResponse(null, { status: 401 }));

const server = setupServer(
  http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("USER") })),
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
  http.get("*/api/citas/mis-citas", () => new HttpResponse(null, { status: 401 })),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Sonner pinta cada aviso en su propio setTimeout: se espera al primero y a que se
// vacíe la cola antes de contarlos.
const avisosEnPantalla = async () => {
  await screen.findByText(AVISO);
  await new Promise((resolver) => setTimeout(resolver, 0));
  return screen.getAllByText(AVISO);
};

describe("AuthContext: sesión caducada (401)", () => {
  it("en una página pública, cierra la sesión sin cambiar de página y avisa", async () => {
    server.use(tokenCaducado());
    iniciarSesionComo("USER");
    renderizarApp("/");

    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("en el área privada, cierra la sesión, avisa y lleva al login", async () => {
    server.use(tokenCaducado());
    iniciarSesionComo("USER");
    const router = renderizarApp("/dashboard");

    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("en el panel de administración, cierra la sesión, avisa y lleva al login", async () => {
    server.use(tokenCaducado());
    iniciarSesionComo("ADMIN");
    const router = renderizarApp("/admin");

    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
  });

  it("varias peticiones que fallan a la vez con 401 dan un solo aviso", async () => {
    iniciarSesionComo("USER");
    renderizarApp("/");
    expect(await screen.findByRole("button", { name: /Hola, Laura/ })).toBeInTheDocument();

    await Promise.allSettled([
      apiClient.get("/citas/mis-citas"),
      apiClient.get("/citas/mis-citas"),
    ]);

    expect(await avisosEnPantalla()).toHaveLength(1);
  });

  it("un 401 avisa una sola vez, aunque la app se haya vuelto a renderizar muchas veces", async () => {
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

    expect(await avisosEnPantalla()).toHaveLength(1);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("un 401 del propio login no es una sesión caducada: no avisa", async () => {
    server.use(http.post("*/api/auth/login", () => new HttpResponse(null, { status: 401 })));
    renderizarApp("/login");

    const usuaria = userEvent.setup();
    await usuaria.type(await screen.findByLabelText("Email"), "laura@example.com");
    await usuaria.type(screen.getByLabelText("Contraseña"), "mal");
    await usuaria.click(screen.getByRole("button", { name: "Iniciar Sesión" }));

    expect(
      await screen.findByText(
        "Error al iniciar sesión. Revisa tus credenciales o inténtalo más tarde.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(AVISO)).not.toBeInTheDocument();
  });
});
