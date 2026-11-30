import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, renderizarApp, tokenDe } from "../../test/autenticacion.jsx";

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
  await usuaria.type(screen.getByLabelText("Confirmar Contraseña"), confirmacion);
  await usuaria.click(screen.getByRole("button", { name: "Registrarse" }));
};

describe("Registro", () => {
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

    expect(await screen.findByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
  });
});
