import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import {
  abrirPanelAdmin,
  elegirOpcion,
  filaCon,
  sesionDeAdministradora,
} from "../../test/panelAdmin.jsx";

const manos = { id: 1, nombre: "Manos" };
const pies = { id: 2, nombre: "Pies" };
const semipermanente = {
  id: 10,
  nombre: "Semipermanente",
  descripcion: "Esmalte que dura tres semanas.",
  precio: 20,
  duracionEnMinutos: 45,
  tipoServicio: manos,
};
const pedicura = {
  id: 11,
  nombre: "Pedicura completa",
  descripcion: "",
  precio: 30.5,
  duracionEnMinutos: 60,
  tipoServicio: pies,
};

let servicios;
let servicioEnviado;
let serviciosBorrados;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/servicios", () => HttpResponse.json(servicios)),
  http.get("*/api/tiposervicios", () => HttpResponse.json([manos, pies])),
  http.post("*/api/admin/servicios", async ({ request }) => {
    servicioEnviado = await request.json();
    servicios = [...servicios, { id: 12, ...servicioEnviado, tipoServicio: manos }];
    return HttpResponse.json({}, { status: 201 });
  }),
  http.put("*/api/admin/servicios/:id", async ({ params, request }) => {
    servicioEnviado = await request.json();
    servicios = servicios.map((s) =>
      String(s.id) === params.id ? { ...s, ...servicioEnviado } : s,
    );
    return HttpResponse.json({});
  }),
  http.delete("*/api/admin/servicios/:id", ({ params }) => {
    serviciosBorrados.push(params.id);
    servicios = servicios.filter((s) => String(s.id) !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  servicios = [semipermanente, pedicura];
  servicioEnviado = undefined;
  serviciosBorrados = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe("Panel: servicios", () => {
  it("lista los servicios con precio y duración", async () => {
    abrirPanelAdmin("/admin/servicios");

    expect(await screen.findByRole("row", { name: /Semipermanente/ })).toHaveTextContent(
      "Semipermanente20.00 €45 min",
    );
    expect(filaCon("Pedicura completa")).toHaveTextContent("Pedicura completa30.50 €60 min");
  });

  it("filtra por nombre y por tipo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");
    const filtro = await screen.findByPlaceholderText("Filtrar por nombre...");

    await usuaria.type(filtro, "pedi");
    expect(screen.queryByRole("row", { name: /Semipermanente/ })).not.toBeInTheDocument();
    expect(filaCon("Pedicura completa")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Limpiar Filtros" }));
    await elegirOpcion(usuaria, screen.getByRole("combobox", { name: /Filtrar por tipo/ }), "Manos");
    expect(filaCon("Semipermanente")).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Pedicura completa/ })).not.toBeInTheDocument();

    await usuaria.type(filtro, "pedi");
    expect(
      screen.getByText("No se encontraron servicios con los filtros aplicados."),
    ).toBeInTheDocument();
  });

  it("añade un servicio", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Servicio" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Servicio" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Uñas de gel");
    await usuaria.type(within(dialogo).getByLabelText("Descripción"), "Con forma y color.");
    await usuaria.clear(within(dialogo).getByLabelText("Precio (€)"));
    await usuaria.type(within(dialogo).getByLabelText("Precio (€)"), "35.5");
    await usuaria.clear(within(dialogo).getByLabelText("Duración (min)"));
    await usuaria.type(within(dialogo).getByLabelText("Duración (min)"), "90");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Tipo de Servicio"), "Manos");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Servicio creado con éxito")).toBeInTheDocument();
    expect(servicioEnviado).toEqual({
      nombre: "Uñas de gel",
      descripcion: "Con forma y color.",
      precio: 35.5,
      duracionEnMinutos: 90,
      tipoServicioId: 1,
    });
    expect(await screen.findByRole("row", { name: /Uñas de gel/ })).toBeInTheDocument();
  });

  it("el formulario no deja guardar un servicio sin nombre ni tipo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Servicio" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Servicio" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await within(dialogo).findByText("El nombre es obligatorio.")).toBeInTheDocument();
    expect(within(dialogo).getByText("El tipo de servicio es obligatorio.")).toBeInTheDocument();
    expect(servicioEnviado).toBeUndefined();
  });

  it("edita un servicio: el formulario sale relleno", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Editar Semipermanente" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Servicio" });
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Semipermanente");
    expect(within(dialogo).getByLabelText("Duración (min)")).toHaveValue(45);
    await usuaria.clear(within(dialogo).getByLabelText("Precio (€)"));
    await usuaria.type(within(dialogo).getByLabelText("Precio (€)"), "22");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Servicio actualizado con éxito")).toBeInTheDocument();
    expect(servicioEnviado).toEqual({
      nombre: "Semipermanente",
      descripcion: "Esmalte que dura tres semanas.",
      precio: 22,
      duracionEnMinutos: 45,
      tipoServicioId: 1,
    });
    await waitFor(() => expect(filaCon("Semipermanente")).toHaveTextContent("22.00 €"));
  });

  it("borra un servicio tras confirmarlo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Eliminar Pedicura completa" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("Servicio eliminado con éxito")).toBeInTheDocument();
    expect(serviciosBorrados).toEqual(["11"]);
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /Pedicura completa/ })).not.toBeInTheDocument(),
    );
  });

  it("si no se puede borrar (409), muestra el mensaje del backend y el servicio sigue", async () => {
    server.use(
      http.delete("*/api/admin/servicios/:id", () =>
        HttpResponse.json({ message: "No se puede borrar un servicio con citas." }, { status: 409 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Eliminar Semipermanente" }));
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se puede borrar un servicio con citas.")).toBeInTheDocument();
    expect(filaCon("Semipermanente")).toBeInTheDocument();
  });

  it("si borrar falla sin mensaje, muestra uno genérico", async () => {
    server.use(
      http.delete("*/api/admin/servicios/:id", () => new HttpResponse(null, { status: 500 })),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/servicios");

    await usuaria.click(await screen.findByRole("button", { name: "Eliminar Semipermanente" }));
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se pudo eliminar el servicio.")).toBeInTheDocument();
  });
});
