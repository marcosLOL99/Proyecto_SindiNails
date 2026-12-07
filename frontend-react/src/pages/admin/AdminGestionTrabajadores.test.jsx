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

const sindi = { id: 3, nombre: "Sindi", apellidos: "García", activo: true };
const marta = { id: 4, nombre: "Marta", apellidos: "López", activo: true };
const rosa = { id: 5, nombre: "Rosa", apellidos: "Gil", activo: false };

const vacaciones = {
  id: 70,
  fechaHoraInicio: "2030-01-20T09:00:00",
  fechaHoraFin: "2030-01-22T20:00:00",
  motivo: "Vacaciones",
  tipo: "TRABAJADOR",
  trabajadorId: 3,
};
const reyes = {
  id: 80,
  fechaHoraInicio: "2030-01-06T00:00:00",
  fechaHoraFin: "2030-01-06T23:59:00",
  motivo: "Reyes",
  tipo: "GLOBAL",
  trabajadorId: null,
};

let trabajadoras;
let ausenciasDeSindi;
let festivos;
let trabajadoraEnviada;
let bloqueoEnviado;
let borrados;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/trabajadores", () => HttpResponse.json(trabajadoras)),
  http.get("*/api/admin/bloqueos/globales", () => HttpResponse.json(festivos)),
  http.get("*/api/admin/bloqueos/trabajador/:id", ({ params }) =>
    HttpResponse.json(params.id === "3" ? ausenciasDeSindi : []),
  ),
  http.post("*/api/admin/trabajadores", async ({ request }) => {
    trabajadoraEnviada = await request.json();
    trabajadoras = [...trabajadoras, { id: 6, ...trabajadoraEnviada }];
    return HttpResponse.json({}, { status: 201 });
  }),
  http.put("*/api/admin/trabajadores/:id", async ({ params, request }) => {
    trabajadoraEnviada = await request.json();
    trabajadoras = trabajadoras.map((t) =>
      String(t.id) === params.id ? { ...t, ...trabajadoraEnviada } : t,
    );
    return HttpResponse.json({});
  }),
  http.delete("*/api/admin/trabajadores/:id", ({ params }) => {
    borrados.push(`trabajadora ${params.id}`);
    trabajadoras = trabajadoras.map((t) =>
      String(t.id) === params.id ? { ...t, activo: false } : t,
    );
    return new HttpResponse(null, { status: 204 });
  }),
  http.post("*/api/admin/bloqueos", async ({ request }) => {
    bloqueoEnviado = await request.json();
    return HttpResponse.json({}, { status: 201 });
  }),
  http.delete("*/api/admin/bloqueos/:id", ({ params }) => {
    borrados.push(`bloqueo ${params.id}`);
    ausenciasDeSindi = ausenciasDeSindi.filter((a) => String(a.id) !== params.id);
    festivos = festivos.filter((f) => String(f.id) !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  trabajadoras = [sindi, marta, rosa];
  ausenciasDeSindi = [vacaciones];
  festivos = [reyes];
  trabajadoraEnviada = undefined;
  bloqueoEnviado = undefined;
  borrados = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const escribirFecha = async (usuaria, campo, valor) => {
  await usuaria.clear(campo);
  await usuaria.type(campo, valor);
};

describe("Panel: trabajadoras", () => {
  it("lista las trabajadoras con su estado, y filtra por nombre o apellidos", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    expect(await screen.findByRole("row", { name: /Sindi García/ })).toHaveTextContent("Activo");
    expect(filaCon("Rosa Gil")).toHaveTextContent("Inactivo");

    await usuaria.type(screen.getByPlaceholderText("Filtrar por nombre o apellidos..."), "lóp");
    expect(filaCon("Marta López")).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Sindi García/ })).not.toBeInTheDocument();

    await usuaria.clear(screen.getByPlaceholderText("Filtrar por nombre o apellidos..."));
    await usuaria.type(screen.getByPlaceholderText("Filtrar por nombre o apellidos..."), "sindi");
    expect(filaCon("Sindi García")).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Marta López/ })).not.toBeInTheDocument();

    await usuaria.type(screen.getByPlaceholderText("Filtrar por nombre o apellidos..."), "zzz");
    expect(screen.getByText("No se encontraron trabajadores.")).toBeInTheDocument();
  });

  it("añade una trabajadora (activa por defecto)", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Trabajador" }));
    const dialogo = await screen.findByRole("dialog", { name: "Añadir Trabajador" });
    expect(within(dialogo).getByRole("switch", { name: "Activo" })).toBeChecked();
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Eva");
    await usuaria.type(within(dialogo).getByLabelText("Apellidos"), "Soto");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Trabajador creado con éxito")).toBeInTheDocument();
    expect(trabajadoraEnviada).toEqual({ nombre: "Eva", apellidos: "Soto", activo: true });
    expect(await screen.findByRole("row", { name: /Eva Soto/ })).toBeInTheDocument();
  });

  it("edita una trabajadora y la desactiva", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Editar Marta López" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Trabajador" });
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Marta");
    await usuaria.click(within(dialogo).getByRole("switch", { name: "Activo" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Trabajador actualizado con éxito")).toBeInTheDocument();
    expect(trabajadoraEnviada).toEqual({ nombre: "Marta", apellidos: "López", activo: false });
    await waitFor(() => expect(filaCon("Marta López")).toHaveTextContent("Inactivo"));
  });

  it("desactiva una trabajadora tras confirmarlo (sigue en la lista como inactiva)", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Desactivar Marta López" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    expect(
      within(confirmacion).getByText(
        "La trabajadora quedará inactiva y no se podrá reservar con ella.",
      ),
    ).toBeInTheDocument();
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("Trabajadora desactivada.")).toBeInTheDocument();
    expect(borrados).toEqual(["trabajadora 4"]);
    await waitFor(() => expect(filaCon("Marta López")).toHaveTextContent("Inactivo"));
  });

  it("si no se puede desactivar, muestra el mensaje del backend", async () => {
    server.use(
      http.delete("*/api/admin/trabajadores/:id", () =>
        HttpResponse.json({ message: "Trabajador no encontrado con id: 4" }, { status: 404 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Desactivar Marta López" }));
    await usuaria.click(await screen.findByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("Trabajador no encontrado con id: 4")).toBeInTheDocument();
  });

  it("si desactivar falla sin mensaje, muestra uno genérico", async () => {
    server.use(
      http.delete("*/api/admin/trabajadores/:id", () => new HttpResponse(null, { status: 500 })),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Desactivar Marta López" }));
    await usuaria.click(await screen.findByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("No se pudo desactivar la trabajadora.")).toBeInTheDocument();
  });

  it("al elegir una trabajadora, muestra sus ausencias", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");
    expect(
      await screen.findByText("Selecciona un trabajador para ver sus ausencias."),
    ).toBeInTheDocument();

    await usuaria.click(within(screen.getByRole("main")).getByText("Sindi García"));
    expect(await screen.findByText("Ausencias de Sindi")).toBeInTheDocument();
    expect(await screen.findByText("Vacaciones")).toBeInTheDocument();
    expect(screen.getByText("Desde: 20/1/30, 9:00")).toBeInTheDocument();
    expect(screen.getByText("Hasta: 22/1/30, 20:00")).toBeInTheDocument();

    await usuaria.click(screen.getByText("Marta López"));
    expect(
      await screen.findByText("Este trabajador no tiene ausencias registradas."),
    ).toBeInTheDocument();
  });

  it("si no se pueden cargar las ausencias de otra trabajadora, no se quedan las de la anterior", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");
    await usuaria.click(await within(await screen.findByRole("main")).findByText("Sindi García"));
    await screen.findByText("Vacaciones");

    server.use(
      http.get("*/api/admin/bloqueos/trabajador/:id", () => new HttpResponse(null, { status: 500 })),
    );
    await usuaria.click(screen.getByText("Marta López"));

    expect(await screen.findByText("No se pudieron cargar las ausencias.")).toBeInTheDocument();
    expect(screen.queryByText("Vacaciones")).not.toBeInTheDocument();
    expect(screen.getByText("Selecciona un trabajador para ver sus ausencias.")).toBeInTheDocument();
  });

  it("si las ausencias de la anterior llegan tarde, se muestran las de la trabajadora elegida", async () => {
    let soltarLasDeSindi;
    const lasDeSindi = new Promise((resolver) => (soltarLasDeSindi = resolver));
    server.use(
      http.get("*/api/admin/bloqueos/trabajador/:id", async ({ params }) => {
        if (params.id === "3") {
          await lasDeSindi;
          return HttpResponse.json([vacaciones]);
        }
        return HttpResponse.json([]);
      }),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await within(await screen.findByRole("main")).findByText("Sindi García"));
    await usuaria.click(screen.getByText("Marta López"));
    expect(await screen.findByText("Ausencias de Marta")).toBeInTheDocument();
    soltarLasDeSindi();

    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.getByText("Ausencias de Marta")).toBeInTheDocument();
    expect(screen.queryByText("Vacaciones")).not.toBeInTheDocument();
  });

  it("muestra los festivos globales", async () => {
    abrirPanelAdmin("/admin/trabajadores");

    expect(await screen.findByText("Reyes")).toBeInTheDocument();
    expect(screen.getByText("6/1/2030 - 6/1/2030")).toBeInTheDocument();
  });

  it("registra una ausencia de una trabajadora activa", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Ausencia" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar Nueva Ausencia" });
    expect(within(dialogo).getByLabelText("Fecha Inicio")).toHaveValue("2030-01-14");
    expect(within(dialogo).getByLabelText("Hora Inicio")).toHaveValue("09:00");
    expect(within(dialogo).getByLabelText("Hora Fin")).toHaveValue("20:00");

    await usuaria.click(within(dialogo).getByLabelText("Trabajador"));
    // Solo se ofrecen las trabajadoras activas.
    expect(await screen.findByRole("option", { name: "Sindi García" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Rosa Gil" })).not.toBeInTheDocument();
    await usuaria.click(screen.getByRole("option", { name: "Sindi García" }));

    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Inicio"), "2030-02-03");
    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Fin"), "2030-02-04");
    await usuaria.type(within(dialogo).getByLabelText("Motivo de la ausencia"), "Médico");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Ausencia registrada con éxito.")).toBeInTheDocument();
    expect(bloqueoEnviado).toEqual({
      trabajadorId: 3,
      fechaHoraInicio: "2030-02-03T09:00:00",
      fechaHoraFin: "2030-02-04T20:00:00",
      motivo: "Médico",
      tipo: "TRABAJADOR",
    });
  });

  it("no deja registrar una ausencia que acaba antes de empezar", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Ausencia" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar Nueva Ausencia" });
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Sindi García");
    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Fin"), "2030-01-13");
    await usuaria.type(within(dialogo).getByLabelText("Motivo de la ausencia"), "Médico");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(
      await within(dialogo).findByText("La fecha y hora de fin debe ser posterior a la de inicio."),
    ).toBeInTheDocument();
    expect(bloqueoEnviado).toBeUndefined();
  });

  it("si la ausencia deja citas fuera (409), avisa con el mensaje del backend", async () => {
    server.use(
      http.post("*/api/admin/bloqueos", () =>
        HttpResponse.json(
          { message: "Hay citas sin cancelar en ese periodo. Muévelas o cancélalas antes." },
          { status: 409 },
        ),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Ausencia" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar Nueva Ausencia" });
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajador"), "Sindi García");
    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Fin"), "2030-01-15");
    await usuaria.type(within(dialogo).getByLabelText("Motivo de la ausencia"), "Médico");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText("Hay citas sin cancelar en ese periodo. Muévelas o cancélalas antes."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Registrar Nueva Ausencia" })).toBeInTheDocument();
  });

  // Antes salía de toISOString() (UTC): entre las 00:00 y la 01:00 (02:00 en verano)
  // proponía el día anterior.
  it("la fecha de inicio por defecto es la de hoy en el salón, también a las 00:30", async () => {
    vi.setSystemTime(new Date("2030-01-14T00:30:00"));
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Ausencia" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar Nueva Ausencia" });

    expect(within(dialogo).getByLabelText("Fecha Inicio")).toHaveValue("2030-01-14");
  });

  it("registra un festivo para todo el salón (sin trabajadora)", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Añadir Festivo" }));
    const dialogo = await screen.findByRole("dialog", { name: "Registrar Nuevo Festivo" });
    expect(within(dialogo).queryByLabelText("Trabajador")).not.toBeInTheDocument();
    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Inicio"), "2030-05-01");
    await escribirFecha(usuaria, within(dialogo).getByLabelText("Fecha Fin"), "2030-05-01");
    await usuaria.type(within(dialogo).getByLabelText("Motivo del festivo"), "Día del Trabajo");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Ausencia registrada con éxito.")).toBeInTheDocument();
    expect(bloqueoEnviado).toEqual({
      trabajadorId: null,
      fechaHoraInicio: "2030-05-01T09:00:00",
      fechaHoraFin: "2030-05-01T20:00:00",
      motivo: "Día del Trabajo",
      tipo: "GLOBAL",
    });
  });

  it("borra una ausencia tras confirmarlo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");
    await usuaria.click(await within(await screen.findByRole("main")).findByText("Sindi García"));
    await screen.findByText("Vacaciones");

    await usuaria.click(screen.getByRole("button", { name: "Eliminar ausencia Vacaciones" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    expect(within(confirmacion).getByText("Se eliminará «Vacaciones».")).toBeInTheDocument();
    expect(borrados).toEqual([]);
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("El periodo de ausencia ha sido eliminado.")).toBeInTheDocument();
    expect(borrados).toEqual(["bloqueo 70"]);
    expect(
      await screen.findByText("Este trabajador no tiene ausencias registradas."),
    ).toBeInTheDocument();
  });

  it("borra un festivo tras confirmarlo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Eliminar festivo Reyes" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    expect(within(confirmacion).getByText("Se eliminará «Reyes».")).toBeInTheDocument();
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No hay festivos globales registrados.")).toBeInTheDocument();
    expect(borrados).toEqual(["bloqueo 80"]);
  });

  it("si se cancela la confirmación, no borra la ausencia", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/trabajadores");

    await usuaria.click(await screen.findByRole("button", { name: "Eliminar festivo Reyes" }));
    await usuaria.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(borrados).toEqual([]);
    expect(screen.getByText("Reyes")).toBeInTheDocument();
  });
});
