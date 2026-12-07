import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// Lunes 14 de enero de 2030.
const AHORA = new Date("2030-01-14T12:00:00");

const clienta = (id, nombre, apellidos, telefono, otros = {}) => ({
  id,
  nombre,
  apellidos,
  telefono,
  email: null,
  notas: null,
  tieneCuenta: true,
  role: "USER",
  ultimaVisita: null,
  ...otros,
});
const rocio = clienta(1, "Rocío", "Sánchez", "600 111 222", {
  email: "rocio@example.com",
  ultimaVisita: "2029-12-20T10:00:00",
});
const ana = clienta(2, "Ana", "Ruiz", "611222333", { tieneCuenta: false, ultimaVisita: "2030-01-10T17:00:00" });
const marta = clienta(3, "Marta", null, "622333444", { tieneCuenta: false });

let clientas;
let enviadas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/clientes", () =>
    clientas === "error" ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(clientas),
  ),
  http.post("*/api/admin/clientes", async ({ request }) => {
    const datos = await request.json();
    enviadas.push(["POST clientes", datos]);
    return HttpResponse.json({ ...clienta(9, datos.nombre, datos.apellidos, datos.telefono), ...datos, id: 9 }, { status: 201 });
  }),
  http.get("*/api/admin/clientes/:id/ficha", ({ params }) =>
    HttpResponse.json({
      clienta: clienta(Number(params.id), "Lucía", "Gómez", "633444555"),
      gastado: 0,
      visitas: 0,
      noVino: 0,
      canceladas: 0,
      citas: [],
    }),
  ),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  clientas = [rocio, ana, marta];
  enviadas = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirClientas = () => {
  const router = abrirPanelAdmin("/admin/clientes");
  return { router, usuaria: userEvent.setup() };
};

const filas = async () => within(await screen.findByRole("list", { name: "Clientas" })).getAllByRole("listitem");

describe("Lista de clientas", () => {
  it("las enseña por nombre, con su teléfono, su última visita y si tienen cuenta", async () => {
    abrirClientas();

    expect(await screen.findByRole("heading", { level: 1, name: "Clientas" })).toBeInTheDocument();
    const [primera, segunda, tercera] = await filas();
    expect(primera).toHaveTextContent("Ana Ruiz");
    expect(primera).toHaveTextContent("611222333");
    expect(primera).toHaveTextContent("Última visita hace 4 días");
    expect(primera).toHaveTextContent("Sin cuenta");
    expect(segunda).toHaveTextContent("Marta");
    expect(segunda).toHaveTextContent("Aún no ha venido");
    expect(tercera).toHaveTextContent("Rocío Sánchez");
    expect(tercera).toHaveTextContent("Última visita hace 25 días");
    expect(tercera).not.toHaveTextContent("Sin cuenta");
    expect(within(tercera).getByRole("link", { name: /^Rocío Sánchez/ })).toHaveAttribute("href", "/admin/clientes/1");
  });

  it("busca por nombre sin tildes, por teléfono con espacios y por email", async () => {
    const { usuaria } = abrirClientas();
    const buscar = await screen.findByRole("searchbox", { name: "Buscar clienta" });

    await usuaria.type(buscar, "rocio");
    expect((await filas()).map((f) => f.textContent)).toEqual([expect.stringContaining("Rocío Sánchez")]);

    await usuaria.clear(buscar);
    await usuaria.type(buscar, "611 222");
    expect((await filas()).map((f) => f.textContent)).toEqual([expect.stringContaining("Ana Ruiz")]);

    await usuaria.clear(buscar);
    await usuaria.type(buscar, "@example");
    expect((await filas()).map((f) => f.textContent)).toEqual([expect.stringContaining("Rocío Sánchez")]);

    await usuaria.clear(buscar);
    await usuaria.type(buscar, "zzz");
    expect(screen.getByText("Ninguna clienta coincide con «zzz».")).toBeInTheDocument();
  });

  it("sin clientas, invita a dar de alta la primera", async () => {
    clientas = [];
    abrirClientas();

    expect(await screen.findByText("Aún no hay clientas")).toBeInTheDocument();
  });

  it("si no cargan, lo dice y deja reintentarlo", async () => {
    clientas = "error";
    const { usuaria } = abrirClientas();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar las clientas.");
    clientas = [rocio];
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await filas()).toHaveLength(1);
  });
});

describe("Nueva clienta", () => {
  it("se da de alta sin cuenta y se abre su ficha", async () => {
    const { router, usuaria } = abrirClientas();
    await usuaria.click(await screen.findByRole("button", { name: "Nueva clienta" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva clienta" });

    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Lucía");
    await usuaria.type(within(dialogo).getByLabelText("Apellidos (opcional)"), "Gómez");
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "633444555");
    await usuaria.type(within(dialogo).getByLabelText("Notas internas (opcional)"), "Prefiere por la tarde.");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Dar de alta" }));

    expect(await screen.findByText("Clienta dada de alta.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      ["POST clientes", { nombre: "Lucía", apellidos: "Gómez", telefono: "633444555", email: "", notas: "Prefiere por la tarde." }],
    ]);
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/clientes/9"));
  });

  it("dice qué falta antes de enviarla", async () => {
    const { usuaria } = abrirClientas();
    await usuaria.click(await screen.findByRole("button", { name: "Nueva clienta" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva clienta" });

    await usuaria.type(within(dialogo).getByLabelText("Email (opcional)"), "no-es-un-email");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Dar de alta" }));

    expect(await within(dialogo).findByText("Escribe el nombre.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Escribe el teléfono.")).toBeInTheDocument();
    expect(within(dialogo).getByText("El email no es válido.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("las notas no pasan de 2000 caracteres", async () => {
    const { usuaria } = abrirClientas();
    await usuaria.click(await screen.findByRole("button", { name: "Nueva clienta" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva clienta" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Lucía");
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "633444555");
    await usuaria.click(within(dialogo).getByLabelText("Notas internas (opcional)"));
    await usuaria.paste("a".repeat(2001));

    await usuaria.click(within(dialogo).getByRole("button", { name: "Dar de alta" }));

    expect(await within(dialogo).findByText("Las notas no pueden pasar de 2000 caracteres.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("si el email ya está en uso, lo dice sin cerrar", async () => {
    server.use(
      http.post("*/api/admin/clientes", () => HttpResponse.json({ message: "El email ya está en uso." }, { status: 409 })),
    );
    const { usuaria } = abrirClientas();
    await usuaria.click(await screen.findByRole("button", { name: "Nueva clienta" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva clienta" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Lucía");
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "633444555");
    await usuaria.type(within(dialogo).getByLabelText("Email (opcional)"), "rocio@example.com");

    await usuaria.click(within(dialogo).getByRole("button", { name: "Dar de alta" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("El email ya está en uso.");
  });
});
