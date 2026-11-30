import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../test/panelAdmin.jsx";

const laura = {
  id: 1,
  nombre: "Laura",
  apellidos: "Pérez",
  email: "laura@example.com",
  telefono: "600111222",
  role: "USER",
};
const ana = {
  id: 2,
  nombre: "Ana",
  apellidos: "Ruiz",
  email: "ana@correo.es",
  telefono: "",
  role: "USER",
};
const bea = {
  id: 3,
  nombre: "Bea",
  apellidos: "Martín",
  email: "bea@example.com",
  telefono: "611222333",
  role: "USER",
};

let clientas;
let edicionEnviada;
let clientasBorradas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/clientes", () => HttpResponse.json(structuredClone(clientas))),
  http.put("*/api/admin/clientes/:id", async ({ params, request }) => {
    edicionEnviada = await request.json();
    clientas = clientas.map((c) => (String(c.id) === params.id ? { ...c, ...edicionEnviada } : c));
    return HttpResponse.json({});
  }),
  http.delete("*/api/admin/clientes/:id", ({ params }) => {
    clientasBorradas.push(params.id);
    clientas = clientas.filter((c) => String(c.id) !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
  // El backend no tiene POST /api/admin/clientes: Spring responde 405 sin mensaje.
  http.post("*/api/admin/clientes", () => new HttpResponse(null, { status: 405 })),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  clientas = [laura, ana, bea];
  edicionEnviada = undefined;
  clientasBorradas = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

// La lista de clientas no tiene nombre accesible: cada clienta se reconoce por su email.
const clientasDeLaLista = () =>
  screen.getAllByRole("listitem").filter((item) => item.textContent.includes("@"));
// La primera aparición del nombre es la de la lista (la segunda, la del detalle).
const elegirClienta = async (usuaria, nombre) => {
  await usuaria.click((await screen.findAllByText(nombre))[0]);
};

describe("Panel: clientas", () => {
  it("lista las clientas ordenadas por nombre, con su email", async () => {
    abrirPanelAdmin("/admin/clientes");

    expect(await screen.findByText("Clientes (3)")).toBeInTheDocument();
    const nombres = clientasDeLaLista().map((item) => item.textContent);
    expect(nombres).toEqual([
      "ARAna Ruizana@correo.es",
      "BMBea Martínbea@example.com",
      "LPLaura Pérezlaura@example.com",
    ]);
  });

  it("filtra por nombre, apellidos o email, y el filtro se puede limpiar", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    const filtro = await screen.findByPlaceholderText("Filtrar por nombre, apellidos o email...");

    await usuaria.type(filtro, "MARTÍN");
    expect(screen.getByText("Clientes (1)")).toBeInTheDocument();
    expect(clientasDeLaLista().map((item) => item.textContent)).toEqual([
      "BMBea Martínbea@example.com",
    ]);

    await usuaria.clear(filtro);
    await usuaria.type(filtro, "correo.es");
    expect(clientasDeLaLista().map((item) => item.textContent)).toEqual([
      "ARAna Ruizana@correo.es",
    ]);

    await usuaria.clear(filtro);
    await usuaria.type(filtro, "nadie");
    expect(screen.getByText("No se encontraron clientes.")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Limpiar Filtro" }));
    expect(screen.getByText("Clientes (3)")).toBeInTheDocument();
  });

  it("al elegir una clienta, muestra sus datos", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    expect(await screen.findByText("Selecciona un cliente para ver sus detalles")).toBeInTheDocument();

    await elegirClienta(usuaria, "Laura Pérez");
    expect(screen.getByText("600111222")).toBeInTheDocument();
    expect(screen.getAllByText("laura@example.com")).toHaveLength(2);

    await elegirClienta(usuaria, "Ana Ruiz");
    expect(screen.getByText("No especificado")).toBeInTheDocument();
  });

  it("edita una clienta: el formulario sale relleno y guarda los cambios", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Laura Pérez");

    await usuaria.click(screen.getByRole("button", { name: "Editar Laura Pérez" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Cliente" });
    const telefono = within(dialogo).getByLabelText("Teléfono");
    expect(telefono).toHaveValue("600111222");
    await usuaria.clear(telefono);
    await usuaria.type(telefono, "699000111");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Cliente actualizado con éxito")).toBeInTheDocument();
    expect(edicionEnviada).toEqual({
      nombre: "Laura",
      apellidos: "Pérez",
      email: "laura@example.com",
      telefono: "699000111",
      activo: true,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Tras editar la clienta que estaba elegida, el detalle se cierra.
    expect(screen.getByText("Selecciona un cliente para ver sus detalles")).toBeInTheDocument();
  });

  it("el formulario valida los datos antes de enviarlos", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Laura Pérez");

    await usuaria.click(screen.getByRole("button", { name: "Editar Laura Pérez" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Cliente" });
    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "123");
    await usuaria.clear(within(dialogo).getByLabelText("Nombre"));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await within(dialogo).findByText("El nombre es obligatorio.")).toBeInTheDocument();
    expect(
      within(dialogo).getByText("El teléfono debe tener al menos 9 dígitos."),
    ).toBeInTheDocument();
    expect(edicionEnviada).toBeUndefined();
  });

  it("si el email ya está en uso (409), avisa con el mensaje del backend", async () => {
    server.use(
      http.put("*/api/admin/clientes/:id", () =>
        HttpResponse.json({ message: "El email ya está en uso." }, { status: 409 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Laura Pérez");

    await usuaria.click(screen.getByRole("button", { name: "Editar Laura Pérez" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Cliente" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("El email ya está en uso.")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Editar Cliente" })).toBeInTheDocument();
  });

  // CARACTERIZACIÓN — SOSPECHOSO: el backend no tiene POST /api/admin/clientes, así que
  // "Añadir Cliente" no puede funcionar nunca.
  it("caracteriza: añadir una clienta siempre falla (el backend no lo permite)", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cliente" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Cliente" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Carla");
    await usuaria.type(within(dialogo).getByLabelText("Apellidos"), "Sanz");
    await usuaria.type(within(dialogo).getByLabelText("Email"), "carla@example.com");
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "622333444");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("No se pudo guardar el cliente.")).toBeInTheDocument();
    expect(screen.getByText("Clientes (3)")).toBeInTheDocument();
  });

  it("borra una clienta tras confirmarlo (el diálogo avisa de que es permanente)", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Bea Martín");

    await usuaria.click(screen.getByRole("button", { name: "Eliminar Bea Martín" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    expect(
      within(confirmacion).getByText("Esta acción eliminará permanentemente al cliente."),
    ).toBeInTheDocument();
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("Cliente eliminado con éxito")).toBeInTheDocument();
    expect(clientasBorradas).toEqual(["3"]);
    await waitFor(() => expect(screen.getByText("Clientes (2)")).toBeInTheDocument());
    expect(screen.getByText("Selecciona un cliente para ver sus detalles")).toBeInTheDocument();
  });

  it("si no se puede borrar (409), muestra el mensaje del backend y la clienta sigue", async () => {
    server.use(
      http.delete("*/api/admin/clientes/:id", () =>
        HttpResponse.json({ message: "No se puede borrar una clienta con citas." }, { status: 409 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Laura Pérez");

    await usuaria.click(screen.getByRole("button", { name: "Eliminar Laura Pérez" }));
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se puede borrar una clienta con citas.")).toBeInTheDocument();
    expect(screen.getByText("Clientes (3)")).toBeInTheDocument();
  });

  it("si borrar falla sin mensaje, muestra uno genérico", async () => {
    server.use(
      http.delete("*/api/admin/clientes/:id", () => new HttpResponse(null, { status: 500 })),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/clientes");
    await elegirClienta(usuaria, "Laura Pérez");

    await usuaria.click(screen.getByRole("button", { name: "Eliminar Laura Pérez" }));
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se pudo eliminar el cliente.")).toBeInTheDocument();
  });

  it("si no se pueden cargar las clientas, muestra un error", async () => {
    server.use(http.get("*/api/admin/clientes", () => new HttpResponse(null, { status: 500 })));
    abrirPanelAdmin("/admin/clientes");

    expect(await screen.findByText("No se pudieron cargar los clientes.")).toBeInTheDocument();
  });
});
