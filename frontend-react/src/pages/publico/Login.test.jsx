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
  await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));
};

describe("Login", () => {
  it("al llegar desde una página privada que no es una reserva, no habla de reservar", async () => {
    renderizarApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Inicia sesión" })).toBeInTheDocument();
    expect(screen.queryByText(/Para reservar, inicia sesión/)).not.toBeInTheDocument();
  });

  it("tras entrar, volver atrás no lleva otra vez al login", async () => {
    usuariaActual = clienta;
    const router = renderizarApp("/");
    await router.navigate("/login");

    await rellenarYEntrar("laura@example.com", "secreta123");
    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    await router.navigate(-1);

    expect(router.state.location.pathname).toBe("/");
  });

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

    expect(await screen.findByRole("button", { name: "Crear cuenta" })).toBeInTheDocument();
  });

  it("si falta algún dato, lo dice junto a su campo, lleva el foco al primero y no envía nada", async () => {
    renderizarApp("/login");

    await userEvent.click(await screen.findByRole("button", { name: "Iniciar sesión" }));

    const email = screen.getByLabelText("Email");
    expect(email).toHaveAccessibleDescription("Escribe tu email.");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveFocus();
    expect(screen.getByLabelText("Contraseña")).toHaveAccessibleDescription("Escribe tu contraseña.");
    expect(credencialesEnviadas).toBeUndefined();
  });

  it("los campos dicen qué son, para que el navegador y el gestor de contraseñas los rellenen", async () => {
    renderizarApp("/login");

    expect(await screen.findByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "current-password");
  });

  it("se puede ver la contraseña que se está escribiendo", async () => {
    renderizarApp("/login");
    const contrasena = await screen.findByLabelText("Contraseña");
    const mostrar = screen.getByRole("button", { name: "Mostrar contraseña" });
    expect(contrasena).toHaveAttribute("type", "password");
    expect(mostrar).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(mostrar);

    expect(contrasena).toHaveAttribute("type", "text");
    expect(mostrar).toHaveAttribute("aria-pressed", "true");
  });

  it("si llega al pulsar reservar, explica que después vuelve a su reserva", async () => {
    renderizarApp("/reservar/10");

    expect(await screen.findByText(/Para reservar, inicia sesión o crea tu cuenta/)).toBeInTheDocument();
  });

  it("si llega al login por su cuenta, no sale ese aviso", async () => {
    renderizarApp("/login");

    expect(await screen.findByRole("heading", { level: 1, name: "Inicia sesión" })).toBeInTheDocument();
    expect(screen.queryByText(/Para reservar/)).not.toBeInTheDocument();
  });
});
