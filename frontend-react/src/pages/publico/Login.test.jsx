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
} from "../../test/autenticacion.jsx";

let credencialesEnviadas;
let usuariaActual;
let autorizacionDeUsersMe;

const server = setupServer(
  http.post("*/api/auth/login", async ({ request }) => {
    credencialesEnviadas = await request.json();
    return HttpResponse.json({ token: tokenDe(usuariaActual.role, usuariaActual.email) });
  }),
  http.get("*/api/users/me", ({ request }) => {
    autorizacionDeUsersMe = request.headers.get("Authorization");
    return HttpResponse.json(usuariaActual);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  credencialesEnviadas = undefined;
  usuariaActual = undefined;
  autorizacionDeUsersMe = undefined;
});
afterAll(() => server.close());

const rellenarYEntrar = async (email, password) => {
  const usuaria = userEvent.setup();
  await usuaria.type(await screen.findByLabelText("Email"), email);
  await usuaria.type(screen.getByLabelText("Contraseña"), password);
  await usuaria.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
};

describe("Login", () => {
  it("con credenciales correctas, la clienta entra en su panel y la sesión queda guardada", async () => {
    usuariaActual = clienta;
    renderizarApp("/login");

    await rellenarYEntrar("laura@example.com", "secreta123");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(credencialesEnviadas).toEqual({ email: "laura@example.com", password: "secreta123" });
    expect(localStorage.getItem("token")).toBe(tokenDe("USER", "laura@example.com"));
    expect(autorizacionDeUsersMe).toBe(`Bearer ${tokenDe("USER", "laura@example.com")}`);
    expect(await screen.findByRole("button", { name: /Hola, Laura/ })).toBeInTheDocument();
  });

  it("la administradora también llega al panel de clienta, no al de administración", async () => {
    usuariaActual = administradora;
    renderizarApp("/login");

    await rellenarYEntrar("sindi@example.com", "secreta123");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
  });

  it("con credenciales incorrectas (401 sin cuerpo) muestra un mensaje genérico y no guarda sesión", async () => {
    server.use(http.post("*/api/auth/login", () => new HttpResponse(null, { status: 401 })));
    renderizarApp("/login");

    await rellenarYEntrar("laura@example.com", "mal");

    expect(
      await screen.findByText(
        "Error al iniciar sesión. Revisa tus credenciales o inténtalo más tarde.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi panel" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("si el backend responde con un mensaje, muestra ese mensaje", async () => {
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json({ message: "El email no es válido." }, { status: 400 }),
      ),
    );
    renderizarApp("/login");

    await rellenarYEntrar("laura@example.com", "secreta123");

    expect(await screen.findByText("El email no es válido.")).toBeInTheDocument();
  });

  it("con la sesión ya iniciada, entrar en /login lleva al panel", async () => {
    usuariaActual = clienta;
    iniciarSesionComo("USER");
    renderizarApp("/login");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
  });

  it("desde el login se puede ir al registro", async () => {
    renderizarApp("/login");

    await userEvent.click(await screen.findByRole("link", { name: "Regístrate" }));

    expect(await screen.findByRole("button", { name: "Registrarse" })).toBeInTheDocument();
  });
});
