import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp, tokenDe } from "../../test/autenticacion.jsx";

let datosEnviados;

const server = setupServer(
  http.post("*/api/auth/register", async ({ request }) => {
    datosEnviados = await request.json();
    return HttpResponse.json({ token: tokenDe("USER") });
  }),
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  datosEnviados = undefined;
});
afterAll(() => server.close());

const rellenarYRegistrarse = async ({ confirmacion = "secreta123" } = {}) => {
  const usuaria = userEvent.setup();
  await usuaria.type(await screen.findByLabelText("Nombre"), "Laura");
  await usuaria.type(screen.getByLabelText("Apellidos"), "Pérez");
  await usuaria.type(screen.getByLabelText("Email"), "laura@example.com");
  await usuaria.type(screen.getByLabelText("Teléfono"), "600111222");
  await usuaria.type(screen.getByLabelText("Contraseña"), "secreta123");
  await usuaria.type(screen.getByLabelText("Repite la contraseña"), confirmacion);
  await usuaria.click(screen.getByRole("button", { name: "Crear cuenta" }));
};

describe("Registro", () => {
  it("con la sesión ya iniciada, el registro lleva al panel", async () => {
    iniciarSesionComo("USER");
    const router = renderizarApp("/registro");

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dashboard");
  });

  it("con los datos completos, crea la cuenta, inicia sesión y lleva al panel", async () => {
    renderizarApp("/registro");

    await rellenarYRegistrarse();

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(datosEnviados).toEqual({
      nombre: "Laura",
      apellidos: "Pérez",
      email: "laura@example.com",
      telefono: "600111222",
      password: "secreta123",
    });
    expect(localStorage.getItem("token")).toBe(tokenDe("USER"));
    expect(await screen.findByRole("button", { name: /Hola, Laura/ })).toBeInTheDocument();
  });

  it("si las contraseñas no coinciden, avisa y no envía nada", async () => {
    renderizarApp("/registro");

    await rellenarYRegistrarse({ confirmacion: "otra-cosa" });

    expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
    expect(datosEnviados).toBeUndefined();
  });

  it("si el email ya está en uso (409), muestra el mensaje del backend", async () => {
    server.use(
      http.post("*/api/auth/register", () =>
        HttpResponse.json({ message: "El email ya está en uso." }, { status: 409 }),
      ),
    );
    renderizarApp("/registro");

    await rellenarYRegistrarse();

    expect(await screen.findByText("El email ya está en uso.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Mi panel" })).not.toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("si el backend falla sin mensaje, muestra un mensaje genérico", async () => {
    server.use(http.post("*/api/auth/register", () => new HttpResponse(null, { status: 500 })));
    renderizarApp("/registro");

    await rellenarYRegistrarse();

    expect(
      await screen.findByText("Error al registrar la cuenta. Inténtalo más tarde."),
    ).toBeInTheDocument();
  });

  it("desde el registro se puede ir al login", async () => {
    renderizarApp("/registro");

    await userEvent.click(await screen.findByRole("link", { name: "Inicia sesión" }));

    expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
  });

  it("si faltan datos, lo dice junto a cada campo, lleva el foco al primero y no envía nada", async () => {
    renderizarApp("/registro");

    await userEvent.click(await screen.findByRole("button", { name: "Crear cuenta" }));

    const nombre = screen.getByLabelText("Nombre");
    expect(nombre).toHaveAccessibleDescription("Escribe tu nombre.");
    expect(nombre).toHaveAttribute("aria-invalid", "true");
    expect(nombre).toHaveFocus();
    expect(screen.getByLabelText("Apellidos")).toHaveAccessibleDescription("Escribe tus apellidos.");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Escribe tu email.");
    expect(screen.getByLabelText("Teléfono")).toHaveAccessibleDescription("Escribe tu teléfono.");
    expect(screen.getByLabelText("Contraseña")).toHaveAccessibleDescription("Escribe una contraseña.");
    expect(screen.getByLabelText("Repite la contraseña")).toHaveAccessibleDescription(
      "Repite la contraseña.",
    );
    expect(datosEnviados).toBeUndefined();
  });

  it("si el email no tiene forma de email, lo dice y no envía nada", async () => {
    renderizarApp("/registro");
    const usuaria = userEvent.setup();

    await usuaria.type(await screen.findByLabelText("Email"), "laura-arroba-example");
    await usuaria.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Escribe un email válido.");
    expect(datosEnviados).toBeUndefined();
  });

  it("el aviso de que las contraseñas no coinciden va junto a la contraseña repetida", async () => {
    renderizarApp("/registro");

    await rellenarYRegistrarse({ confirmacion: "otra-cosa" });

    expect(screen.getByLabelText("Repite la contraseña")).toHaveAccessibleDescription(
      "Las contraseñas no coinciden.",
    );
  });

  it("los campos dicen qué son, para que el navegador y el gestor de contraseñas los rellenen", async () => {
    renderizarApp("/registro");

    expect(await screen.findByLabelText("Nombre")).toHaveAttribute("autocomplete", "given-name");
    expect(screen.getByLabelText("Apellidos")).toHaveAttribute("autocomplete", "family-name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("autocomplete", "tel");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Repite la contraseña")).toHaveAttribute("autocomplete", "new-password");
  });

  it("se pueden ver las dos contraseñas, cada una con su botón", async () => {
    renderizarApp("/registro");

    await userEvent.click(await screen.findByRole("button", { name: "Mostrar la contraseña repetida" }));

    expect(screen.getByLabelText("Repite la contraseña")).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Mostrar contraseña" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("si llega desde una reserva pasando por el login, sigue viendo el aviso", async () => {
    renderizarApp("/reservar/10");

    await userEvent.click(await screen.findByRole("link", { name: "Regístrate" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Crea tu cuenta" })).toBeInTheDocument();
    expect(screen.getByText(/Para reservar, inicia sesión o crea tu cuenta/)).toBeInTheDocument();
  });
});
