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

const laura = { id: 1, nombre: "Laura", apellidos: "Pérez", email: "laura@example.com", telefono: "600111222" };
const ana = { id: 2, nombre: "Ana", apellidos: "Ruiz", email: "ana@example.com", telefono: "600222333" };
const sindi = { id: 3, nombre: "Sindi", apellidos: "García", activo: true };
const marta = { id: 4, nombre: "Marta", apellidos: "López", activo: true };
const semipermanente = { id: 10, nombre: "Semipermanente", precio: 20, duracionEnMinutos: 45 };
const pedicura = { id: 11, nombre: "Pedicura completa", precio: 30, duracionEnMinutos: 60 };

const cita = (id, fechaHoraInicio, cliente, servicio, trabajador, estado = "PENDIENTE") => ({
  id,
  fechaHoraInicio,
  estado,
  cliente: { id: cliente.id, nombre: cliente.nombre, apellidos: cliente.apellidos },
  servicio,
  trabajador: { id: trabajador.id, nombre: trabajador.nombre, apellidos: trabajador.apellidos },
});

let citas;
let citaEnviada;
let citasBorradas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/citas", () => HttpResponse.json(citas)),
  http.get("*/api/admin/trabajadores", () => HttpResponse.json([sindi, marta])),
  http.get("*/api/admin/clientes", () => HttpResponse.json([laura, ana])),
  http.get("*/api/servicios", () => HttpResponse.json([semipermanente, pedicura])),
  http.get("*/api/citas/disponibilidad", () => HttpResponse.json(["10:00", "10:15"])),
  http.post("*/api/admin/citas", async ({ request }) => {
    citaEnviada = await request.json();
    citas = [...citas, cita(9, "2030-01-14T10:15:00", ana, pedicura, marta)];
    return HttpResponse.json({}, { status: 201 });
  }),
  http.delete("*/api/admin/citas/:id", ({ params }) => {
    citasBorradas.push(params.id);
    citas = citas.filter((c) => String(c.id) !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  citas = [
    cita(1, "2030-01-15T10:00:00", laura, semipermanente, sindi),
    cita(2, "2030-01-16T17:30:00", ana, pedicura, marta, "CONFIRMADA"),
    cita(3, "2030-01-10T12:00:00", laura, pedicura, marta, "CANCELADA"),
  ];
  citaEnviada = undefined;
  citasBorradas = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe("Panel: citas", () => {
  it("lista las citas con clienta, servicio, trabajadora, fecha y estado", async () => {
    abrirPanelAdmin("/admin/citas");

    expect(await screen.findByRole("row", { name: /Semipermanente/ })).toHaveTextContent(
      "Laura PérezSemipermanenteSindi15 de enero de 2030 a las 10:00pendiente",
    );
    expect(filaCon("16 de enero")).toHaveTextContent(
      "Ana RuizPedicura completaMarta16 de enero de 2030 a las 17:30confirmada",
    );
    expect(filaCon("10 de enero")).toHaveTextContent("cancelada");
  });

  it("filtra por trabajadora y por día, y los filtros se pueden limpiar", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");
    await screen.findByRole("row", { name: /Semipermanente/ });

    await elegirOpcion(
      usuaria,
      screen.getByRole("combobox", { name: /Filtrar por trabajador/ }),
      "Marta López",
    );
    expect(screen.queryByRole("row", { name: /Semipermanente/ })).not.toBeInTheDocument();
    expect(filaCon("16 de enero")).toBeInTheDocument();
    expect(filaCon("10 de enero")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: /Selecciona una fecha/ }));
    // Este calendario no tiene el idioma configurado: los días salen en inglés.
    const calendario = await screen.findByRole("grid");
    await usuaria.click(within(calendario).getByRole("button", { name: /January 16th, 2030/ }));
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /10 de enero/ })).not.toBeInTheDocument(),
    );
    expect(filaCon("16 de enero")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Limpiar Filtros" }));
    expect(filaCon("Semipermanente")).toBeInTheDocument();
    expect(filaCon("10 de enero")).toBeInTheDocument();
  });

  it("sin citas, lo dice", async () => {
    citas = [];
    abrirPanelAdmin("/admin/citas");

    expect(await screen.findByText("No hay citas para mostrar.")).toBeInTheDocument();
  });

  it("añade una cita eligiendo clienta, servicio, trabajadora, día y hora libre", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cita" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Nueva Cita" });
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Cliente"), "Ana Ruiz");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), "Pedicura completa");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Marta López");
    await waitFor(() => expect(within(dialogo).getByLabelText("Hora")).toBeEnabled());
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Hora"), "10:15");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Cita creada con éxito")).toBeInTheDocument();
    expect(citaEnviada).toEqual({
      idCliente: 2,
      idServicio: 11,
      idTrabajador: 4,
      fechaHoraInicio: "2030-01-14T10:15:00",
    });
    expect(await screen.findByText("Lista de citas actualizada.")).toBeInTheDocument();
    expect(await screen.findByRole("row", { name: /14 de enero de 2030 a las 10:15/ })).toBeInTheDocument();
  });

  it("si el hueco no está libre (409), avisa con el mensaje del backend y no cierra el formulario", async () => {
    server.use(
      http.post("*/api/admin/citas", () =>
        HttpResponse.json(
          { message: "La trabajadora no trabaja en el horario seleccionado." },
          { status: 409 },
        ),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cita" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Nueva Cita" });
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Cliente"), "Ana Ruiz");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), "Pedicura completa");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Marta López");
    await waitFor(() => expect(within(dialogo).getByLabelText("Hora")).toBeEnabled());
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Hora"), "10:00");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText("La trabajadora no trabaja en el horario seleccionado."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Añadir Nueva Cita" })).toBeInTheDocument();
  });

  it("el formulario no deja guardar una cita incompleta", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cita" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Nueva Cita" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await within(dialogo).findByText("El cliente es obligatorio.")).toBeInTheDocument();
    expect(within(dialogo).getByText("El servicio es obligatorio.")).toBeInTheDocument();
    expect(within(dialogo).getByText("El trabajador es obligatorio.")).toBeInTheDocument();
    expect(within(dialogo).getByText("La hora es obligatoria.")).toBeInTheDocument();
    expect(citaEnviada).toBeUndefined();
  });

  it("el formulario de editar sale con los datos de la cita", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(
      await screen.findByRole("button", { name: "Editar cita de Laura Pérez el 15 de enero de 2030 a las 10:00" }),
    );
    const dialogo = await screen.findByRole("dialog", { name: "Editar Cita" });
    expect(within(dialogo).getByLabelText("Cliente")).toHaveTextContent("Laura Pérez");
    expect(within(dialogo).getByLabelText("Servicio")).toHaveTextContent("Semipermanente");
    expect(within(dialogo).getByLabelText("Trabajador")).toHaveTextContent("Sindi García");
    expect(within(dialogo).getByLabelText("Fecha")).toHaveTextContent("15 de enero de 2030");
    await waitFor(() => expect(within(dialogo).getByLabelText("Hora")).toHaveTextContent("10:00"));
  });

  it("borra una cita tras confirmarlo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(
      await screen.findByRole("button", { name: "Eliminar cita de Ana Ruiz el 16 de enero de 2030 a las 17:30" }),
    );
    const confirmacion = await screen.findByRole("alertdialog", {
      name: "¿Estás absolutamente seguro?",
    });
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("Cita eliminada con éxito")).toBeInTheDocument();
    expect(citasBorradas).toEqual(["2"]);
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /16 de enero/ })).not.toBeInTheDocument(),
    );
  });

  it("si no se puede borrar una cita, muestra el mensaje del backend y la cita sigue", async () => {
    server.use(
      http.delete("*/api/admin/citas/:id", () =>
        HttpResponse.json({ message: "Cita no encontrada con id: 2" }, { status: 404 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(
      await screen.findByRole("button", { name: "Eliminar cita de Ana Ruiz el 16 de enero de 2030 a las 17:30" }),
    );
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("Cita no encontrada con id: 2")).toBeInTheDocument();
    expect(filaCon("16 de enero")).toBeInTheDocument();
  });

  it("si borrar una cita falla sin mensaje, muestra uno genérico", async () => {
    server.use(http.delete("*/api/admin/citas/:id", () => new HttpResponse(null, { status: 500 })));
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(
      await screen.findByRole("button", { name: "Eliminar cita de Ana Ruiz el 16 de enero de 2030 a las 17:30" }),
    );
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se pudo eliminar la cita.")).toBeInTheDocument();
  });

  it("si el formulario no puede cargar clientas, servicios o trabajadoras, lo dice", async () => {
    server.use(http.get("*/api/servicios", () => new HttpResponse(null, { status: 500 })));
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cita" }));

    expect(
      await screen.findByText("No se pudieron cargar las clientas, los servicios o las trabajadoras."),
    ).toBeInTheDocument();
  });

  it("si las horas de la trabajadora anterior llegan tarde, se ofrecen las de la elegida", async () => {
    let soltarLasDeSindi;
    const lasDeSindi = new Promise((resolver) => (soltarLasDeSindi = resolver));
    server.use(
      http.get("*/api/citas/disponibilidad", async ({ request }) => {
        if (new URL(request.url).searchParams.get("trabajadorId") === "3") {
          await lasDeSindi;
          return HttpResponse.json(["10:00", "10:15"]);
        }
        return HttpResponse.json(["11:00"]);
      }),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/citas");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Cita" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Nueva Cita" });
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), "Pedicura completa");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Sindi García");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Marta López");
    await waitFor(() => expect(within(dialogo).getByLabelText("Hora")).toBeEnabled());
    soltarLasDeSindi();
    await new Promise((resolver) => setTimeout(resolver, 50));

    await usuaria.click(within(dialogo).getByLabelText("Hora"));
    const horas = (await screen.findAllByRole("option")).map((opcion) => opcion.textContent);
    expect(horas).toEqual(["11:00"]);
  });

  it("si no se pueden cargar las citas, muestra un error", async () => {
    server.use(http.get("*/api/admin/citas", () => new HttpResponse(null, { status: 500 })));
    abrirPanelAdmin("/admin/citas");

    expect(
      await screen.findByText(
        "No se pudieron cargar los datos. Por favor, inténtalo de nuevo más tarde.",
      ),
    ).toBeInTheDocument();
  });
});
