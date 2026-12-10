import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, elegirOpcion, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// Lunes 14 de enero de 2030, a las 9:30.
const AHORA = new Date("2030-01-14T09:30:00");

// Sindi no hace la pedicura (11); Marta, todo.
const sindi = { id: 3, nombre: "Sindi", apellidos: "García", activo: true, color: "ROSA", servicios: [10, 12] };
const marta = { id: 4, nombre: "Marta", apellidos: "López", activo: true, color: "SALVIA", servicios: [10, 11, 12] };
const laura = { id: 1, nombre: "Laura", apellidos: "Pérez", email: "laura@example.com", telefono: "600111222" };
const ana = { id: 2, nombre: "Ana", apellidos: "Ruiz", email: null, telefono: "600222333" };
const manos = { id: 1, nombre: "Manos" };
const semipermanente = { id: 10, nombre: "Semipermanente", precio: 20, duracionEnMinutos: 45, tipoServicio: manos };
const pedicura = { id: 11, nombre: "Pedicura completa", precio: 30, duracionEnMinutos: 60, tipoServicio: { id: 2, nombre: "Pies" } };
const retirarGel = { id: 12, nombre: "Retirar gel", precio: 5, duracionEnMinutos: 15, tipoServicio: manos, oculto: true };

const cita = (id, inicio, fin, cliente, servicio, trabajador, estado = "CONFIRMADA") => ({
  id,
  fechaHoraInicio: inicio,
  fechaHoraFin: fin,
  estado,
  cliente: { id: cliente.id, nombre: cliente.nombre, apellidos: cliente.apellidos, telefono: cliente.telefono },
  servicio,
  trabajador: { id: trabajador.id, nombre: trabajador.nombre, apellidos: trabajador.apellidos },
  cobro: null,
});

let todo;
let pedidas;
let enviadas;
let respuestaDeLaCita;

const entre = (desde, hasta) => (fecha) => fecha.slice(0, 10) >= desde && fecha.slice(0, 10) <= hasta;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/agenda", ({ request }) => {
    const params = new URL(request.url).searchParams;
    const [desde, hasta] = [params.get("desde"), params.get("hasta")];
    pedidas.push(`${desde}/${hasta}`);
    if (todo === "error") {
      return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    }
    const dentro = entre(desde, hasta);
    return HttpResponse.json({
      trabajadoras: [sindi, marta],
      turnos: todo.turnos.filter((t) => dentro(t.fecha)),
      ausencias: todo.ausencias.filter((a) => dentro(a.fechaHoraInicio)),
      cierres: [],
      citas: todo.citas.filter((c) => dentro(c.fechaHoraInicio)),
    });
  }),
  http.get("*/api/admin/clientes", () => HttpResponse.json([laura, ana])),
  // El panel ve también los servicios ocultos a las clientas.
  http.get("*/api/admin/servicios", () => HttpResponse.json([semipermanente, pedicura, retirarGel])),
  http.get("*/api/citas/disponibilidad", () => HttpResponse.json(["10:45", "11:00", "11:15"])),
  // Para mover: sin contar la propia cita, así que sale su hora (las 10:00).
  http.get("*/api/admin/citas/:id/horas-libres", ({ params }) =>
    HttpResponse.json(params.id === "1" ? ["10:00", "10:15", "11:00"] : []),
  ),
  http.post("*/api/admin/clientes", async ({ request }) => {
    enviadas.push(["POST clientes", await request.json()]);
    return HttpResponse.json({ id: 50, nombre: "Rocío", telefono: "600999888" }, { status: 201 });
  }),
  http.post("*/api/admin/citas", async ({ request }) => {
    enviadas.push(["POST citas", await request.json()]);
    return respuestaDeLaCita();
  }),
  http.put("*/api/admin/citas/:id", async ({ request, params }) => {
    enviadas.push([`PUT citas/${params.id}`, await request.json()]);
    return HttpResponse.json({});
  }),
  http.post("*/api/admin/citas/:id/cobro", async ({ request, params }) => {
    enviadas.push([`POST citas/${params.id}/cobro`, await request.json()]);
    return HttpResponse.json({});
  }),
  http.delete("*/api/admin/citas/:id/cobro", ({ params }) => {
    enviadas.push([`DELETE citas/${params.id}/cobro`]);
    return HttpResponse.json({});
  }),
  http.patch("*/api/admin/citas/:id/no-presentada", ({ params }) => {
    enviadas.push([`PATCH citas/${params.id}/no-presentada`]);
    return HttpResponse.json({});
  }),
  http.delete("*/api/admin/citas/:id/no-presentada", ({ params }) => {
    enviadas.push([`DELETE citas/${params.id}/no-presentada`]);
    return HttpResponse.json({});
  }),
  http.patch("*/api/admin/citas/:id/cancelar", ({ params }) => {
    enviadas.push([`PATCH citas/${params.id}/cancelar`]);
    return HttpResponse.json({});
  }),
);

// jsdom no aplica media queries: cada test dice si la pantalla es ancha (tablet u ordenador) o de móvil.
const pantallaAncha = (ancha) => {
  window.matchMedia = (query) => ({
    matches: ancha,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
};

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  vi.spyOn(console, "error").mockImplementation(() => {});
  pantallaAncha(true);
  pedidas = [];
  enviadas = [];
  respuestaDeLaCita = () => HttpResponse.json({}, { status: 201 });
  todo = {
    turnos: [
      { trabajadorId: 3, fecha: "2030-01-14", horaInicio: "10:00:00", horaFin: "14:00:00" },
      { trabajadorId: 4, fecha: "2030-01-14", horaInicio: "16:00:00", horaFin: "20:00:00" },
      { trabajadorId: 3, fecha: "2030-01-16", horaInicio: "10:00:00", horaFin: "14:00:00" },
    ],
    ausencias: [
      { trabajadorId: 4, fechaHoraInicio: "2030-01-14T16:00:00", fechaHoraFin: "2030-01-14T17:00:00", motivo: "Médico", tipo: "TRABAJADOR" },
    ],
    citas: [
      cita(1, "2030-01-14T10:00:00", "2030-01-14T10:45:00", laura, semipermanente, sindi),
      cita(2, "2030-01-16T12:00:00", "2030-01-16T13:00:00", ana, pedicura, sindi, "PENDIENTE"),
    ],
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const abrirAgenda = (ruta = "/admin/agenda") => {
  const router = abrirPanelAdmin(ruta);
  return { router, usuaria: userEvent.setup() };
};

const columnaDe = async (nombre) => screen.findByRole("group", { name: nombre });

describe("Vista de día", () => {
  it("enseña a cada trabajadora con sus citas, sus ausencias y sus huecos libres", async () => {
    abrirAgenda();

    expect(await screen.findByRole("heading", { level: 1, name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByText("Lunes, 14 de enero")).toBeInTheDocument();
    const deSindi = await columnaDe("Sindi");
    expect(
      within(deSindi).getByRole("button", { name: /^10:00 a 10:45, Laura Pérez, Semipermanente, Confirmada/ }),
    ).toBeInTheDocument();
    expect(within(deSindi).getByRole("button", { name: "Hueco libre de 10:45 a 14:00 con Sindi" })).toBeInTheDocument();
    const deMarta = screen.getByRole("group", { name: "Marta" });
    expect(within(deMarta).getByText("Médico")).toBeInTheDocument();
    expect(within(deMarta).getByRole("button", { name: "Hueco libre de 17:00 a 20:00 con Marta" })).toBeInTheDocument();
    expect(new Set(pedidas)).toEqual(new Set(["2030-01-14/2030-01-14"]));
  });

  it("pasa al día siguiente y vuelve a hoy", async () => {
    const { router, usuaria } = abrirAgenda();
    await columnaDe("Sindi");

    await usuaria.click(screen.getByRole("button", { name: "Día siguiente" }));

    expect(await screen.findByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?dia=2030-01-15");
    await waitFor(() => expect(pedidas).toContain("2030-01-15/2030-01-15"));

    await usuaria.click(screen.getByRole("button", { name: "Hoy" }));

    expect(await screen.findByText("Lunes, 14 de enero")).toBeInTheDocument();
  });

  it("abre el día que dice la dirección", async () => {
    abrirAgenda("/admin/agenda?dia=2030-01-16");

    expect(await screen.findByText("Miércoles, 16 de enero")).toBeInTheDocument();
    expect(
      within(await columnaDe("Sindi")).getByRole("button", { name: /^12:00 a 13:00, Ana Ruiz, Pedicura completa, Pendiente/ }),
    ).toBeInTheDocument();
  });

  it("si la respuesta de otro día llega tarde, no se pinta", async () => {
    let soltar;
    const retenida = new Promise((resolver) => (soltar = resolver));
    server.use(
      http.get("*/api/admin/agenda", async ({ request }) => {
        if (new URL(request.url).searchParams.get("desde") === "2030-01-14") {
          await retenida;
          const eva = { id: 9, nombre: "Eva", apellidos: "Gil", activo: true, color: "AGUA", servicios: [] };
          return HttpResponse.json({ trabajadoras: [eva], turnos: [], ausencias: [], cierres: [], citas: [] });
        }
      }),
    );
    const { usuaria } = abrirAgenda();

    await usuaria.click(await screen.findByRole("button", { name: "Día siguiente" }));
    expect(await columnaDe("Sindi")).toBeInTheDocument();
    soltar();
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.getByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Sindi" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Eva" })).not.toBeInTheDocument();
  });

  it("mientras carga otro día, no enseña la agenda del anterior", async () => {
    let soltar;
    const retenida = new Promise((resolver) => (soltar = resolver));
    server.use(
      http.get("*/api/admin/agenda", async ({ request }) => {
        if (new URL(request.url).searchParams.get("desde") === "2030-01-15") {
          await retenida;
          return HttpResponse.json({ trabajadoras: [sindi, marta], turnos: [], ausencias: [], cierres: [], citas: [] });
        }
      }),
    );
    const { usuaria } = abrirAgenda();
    expect(within(await columnaDe("Sindi")).getByRole("button", { name: /Laura Pérez/ })).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Día siguiente" }));

    expect(await screen.findByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando la agenda…");
    expect(screen.queryByRole("group", { name: "Sindi" })).not.toBeInTheDocument();
    soltar();
  });

  it("si la agenda no carga, se puede reintentar", async () => {
    todo = "error";
    const { usuaria } = abrirAgenda();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar la agenda.");

    todo = { turnos: [], ausencias: [], citas: [] };
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await columnaDe("Sindi")).toBeInTheDocument();
  });
});

describe("Vista de semana", () => {
  it("elige por defecto a la primera trabajadora activa", async () => {
    const eva = { id: 5, nombre: "Eva", apellidos: "Mora", activo: false, color: "AGUA", servicios: [] };
    server.use(
      http.get("*/api/admin/agenda", () =>
        HttpResponse.json({ trabajadoras: [eva, sindi, marta], turnos: [], ausencias: [], cierres: [], citas: [] }),
      ),
    );
    abrirAgenda("/admin/agenda?vista=semana&dia=2030-01-14");

    expect(await screen.findByRole("button", { name: "Sindi" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Eva" })).toHaveAttribute("aria-pressed", "false");
  });

  it("enseña los siete días de una trabajadora", async () => {
    const { router, usuaria } = abrirAgenda();
    await columnaDe("Sindi");

    await usuaria.click(screen.getByRole("button", { name: "Semana" }));

    expect(await screen.findByText("Semana del 14 al 20 de enero")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?dia=2030-01-14&vista=semana");
    await waitFor(() => expect(pedidas).toContain("2030-01-14/2030-01-20"));
    expect(
      within(await columnaDe("Miércoles 16")).getByRole("button", { name: /^12:00 a 13:00, Ana Ruiz/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: /^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) \d+$/ })).toHaveLength(7);

    await usuaria.click(screen.getByRole("button", { name: "Marta" }));

    expect(within(screen.getByRole("group", { name: "Lunes 14" })).getByText("Médico")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Miércoles 16" })).queryByRole("button", { name: /Ana Ruiz/ }))
      .not.toBeInTheDocument();
  });
});

describe("En el móvil", () => {
  it("se ve un día y una trabajadora, y se cambia de trabajadora", async () => {
    pantallaAncha(false);
    const { usuaria } = abrirAgenda();

    expect(await columnaDe("Sindi")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Marta" })).not.toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Marta" }));

    expect(within(await columnaDe("Marta")).getByText("Médico")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Sindi" })).not.toBeInTheDocument();
  });

  it("la semana es una lista de citas por día", async () => {
    pantallaAncha(false);
    const { usuaria } = abrirAgenda("/admin/agenda?vista=semana&dia=2030-01-14");

    const miercoles = await screen.findByRole("region", { name: "Miércoles 16" });
    expect(within(miercoles).getByRole("button", { name: /^12:00 a 13:00, Ana Ruiz/ })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Martes 15" })).getByText("Sin citas")).toBeInTheDocument();

    await usuaria.click(within(miercoles).getByRole("button", { name: /Ana Ruiz/ }));

    expect(await screen.findByRole("dialog", { name: "Ana Ruiz" })).toBeInTheDocument();
  });
});

describe("Crear una cita", () => {
  it("viniendo de la ficha de una clienta, se abre con ella elegida", async () => {
    const { usuaria } = abrirAgenda({ pathname: "/admin/agenda", state: { nuevaCitaPara: 1 } });

    const dialogo = await screen.findByRole("dialog", { name: "Nueva cita" });

    expect(await within(dialogo).findByText("Laura Pérez")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Día")).toHaveValue("2030-01-14");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Trabajadora"), "Sindi García");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Hora"), "10:45");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Reservar a las 10:45" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        ["POST citas", { idCliente: 1, idServicio: 10, idTrabajador: 3, fechaHoraInicio: "2030-01-14T10:45:00" }],
      ]),
    );
  });

  const abrirHuecoDeSindi = async (usuaria) => {
    await usuaria.click(
      within(await columnaDe("Sindi")).getByRole("button", { name: "Hueco libre de 10:45 a 14:00 con Sindi" }),
    );
    return screen.findByRole("dialog", { name: "Nueva cita" });
  };

  it("el salón puede dar cita con un servicio oculto a las clientas, que sale marcado", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    await usuaria.click(within(dialogo).getByLabelText("Servicio"));

    expect(await screen.findByRole("option", { name: "Retirar gel (oculto), 15 min, 5 €" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Semipermanente, 45 min, 20 €" })).toBeInTheDocument();
  });

  it("al elegir el servicio, quien no lo hace sale al final y marcado (el salón puede darle la cita)", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), "Pedicura completa, 60 min, 30 €");
    await usuaria.click(within(dialogo).getByLabelText("Trabajadora"));

    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual([
      "Marta López",
      "Sindi García (no lo hace)",
    ]);
  });

  it("encuentra a la clienta por su teléfono aunque se escriba con espacios", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "600 111");

    expect(within(dialogo).getByRole("button", { name: /^Laura Pérez/ })).toBeInTheDocument();
  });

  it("si no cargan las horas, lo dice y deja reintentarlo", async () => {
    let falla = true;
    server.use(
      http.get("*/api/citas/disponibilidad", () =>
        falla ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(["10:45"]),
      ),
    );
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("No se pudieron cargar las horas libres.");
    expect(within(dialogo).queryByText(/No hay horas libres/)).not.toBeInTheDocument();
    falla = false;
    await usuaria.click(within(dialogo).getByRole("button", { name: "Reintentar" }));
    expect(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" })).toBeInTheDocument();
  });

  it("mientras busca las horas de otro servicio, no ofrece las del anterior", async () => {
    let soltar;
    const retenida = new Promise((resolver) => (soltar = resolver));
    server.use(
      http.get("*/api/citas/disponibilidad", async ({ request }) => {
        if (new URL(request.url).searchParams.get("servicioId") === "11") {
          await retenida;
          return HttpResponse.json([]);
        }
        return HttpResponse.json(["10:45"]);
      }),
    );
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);
    expect(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" })).toBeInTheDocument();

    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Pedicura completa/);

    expect(await within(dialogo).findByText("Buscando las horas libres…")).toBeInTheDocument();
    expect(within(dialogo).queryByRole("button", { name: /^Reservar a las/ })).not.toBeInTheDocument();
    expect(within(dialogo).queryByText(/No hay horas libres/)).not.toBeInTheDocument();
    soltar();
    expect(await within(dialogo).findByText("No hay horas libres ese día para este servicio.")).toBeInTheDocument();
  });

  it("si no cargan los servicios, lo dice", async () => {
    server.use(http.get("*/api/admin/servicios", () => HttpResponse.json({ message: "Fallo" }, { status: 500 })));
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(
      "No se pudieron cargar las clientas o los servicios. Cierra y vuelve a intentarlo.",
    );
  });

  it("una clienta nueva necesita nombre y teléfono", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "Rocío");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Nueva clienta: Rocío" }));
    await usuaria.clear(within(dialogo).getByLabelText("Nombre"));
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "   ");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);

    await usuaria.click(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" }));

    expect(await within(dialogo).findByText("El nombre es obligatorio.")).toBeInTheDocument();
    expect(within(dialogo).getByText("El teléfono es obligatorio.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("desde un hueco, con una clienta que ya existe", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    const antes = pedidas.length;

    expect(within(dialogo).getByLabelText("Día")).toHaveValue("2030-01-14");
    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "lau");
    await usuaria.click(within(dialogo).getByRole("button", { name: /^Laura Pérez/ }));
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);
    await usuaria.click(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(enviadas).toEqual([
      ["POST citas", { idCliente: 1, idServicio: 10, idTrabajador: 3, fechaHoraInicio: "2030-01-14T10:45:00" }],
    ]);
    expect(await screen.findByText("Cita reservada.")).toBeInTheDocument();
    await waitFor(() => expect(pedidas.length).toBeGreaterThan(antes));
  });

  it("al cambiar de servicio, la hora elegida se queda si sigue libre", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Pedicura completa/);
    await elegirOpcion(usuaria, await within(dialogo).findByLabelText("Hora"), "11:15");

    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);

    expect(await within(dialogo).findByRole("button", { name: "Reservar a las 11:15" })).toBeInTheDocument();
  });

  it("con otra hora de las libres", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "600222");
    await usuaria.click(within(dialogo).getByRole("button", { name: /^Ana Ruiz/ }));
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Pedicura completa/);
    await elegirOpcion(usuaria, await within(dialogo).findByLabelText("Hora"), "11:15");

    await usuaria.click(within(dialogo).getByRole("button", { name: "Reservar a las 11:15" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        ["POST citas", { idCliente: 2, idServicio: 11, idTrabajador: 3, fechaHoraInicio: "2030-01-14T11:15:00" }],
      ]),
    );
  });

  it("con una clienta nueva: primero se da de alta y después se reserva", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "Rocío");
    expect(within(dialogo).queryByRole("button", { name: /^Laura/ })).not.toBeInTheDocument();

    await usuaria.click(within(dialogo).getByRole("button", { name: "Nueva clienta: Rocío" }));
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Rocío");
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "600999888");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);
    await usuaria.click(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        ["POST clientes", { nombre: "Rocío", telefono: "600999888" }],
        ["POST citas", { idCliente: 50, idServicio: 10, idTrabajador: 3, fechaHoraInicio: "2030-01-14T10:45:00" }],
      ]),
    );
  });

  it("sin clienta ni servicio, dice qué falta y no envía nada", async () => {
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);

    await usuaria.click(within(dialogo).getByRole("button", { name: "Reservar" }));

    expect(await within(dialogo).findByText("Elige una clienta o da de alta una nueva.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Elige un servicio.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("si la cita no se puede reservar, lo dice en el formulario y no lo cierra", async () => {
    respuestaDeLaCita = () => HttpResponse.json({ message: "La cita se solapa con otra." }, { status: 409 });
    const { usuaria } = abrirAgenda();
    const dialogo = await abrirHuecoDeSindi(usuaria);
    await usuaria.type(within(dialogo).getByLabelText("Clienta"), "lau");
    await usuaria.click(within(dialogo).getByRole("button", { name: /^Laura Pérez/ }));
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Servicio"), /^Semipermanente/);

    await usuaria.click(await within(dialogo).findByRole("button", { name: "Reservar a las 10:45" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("La cita se solapa con otra.");
    expect(screen.getByRole("dialog", { name: "Nueva cita" })).toBeInTheDocument();
  });

  it("con el botón «Nueva cita», sin hueco elegido", async () => {
    const { usuaria } = abrirAgenda();
    await columnaDe("Sindi");

    await usuaria.click(screen.getByRole("button", { name: "Nueva cita" }));

    const dialogo = await screen.findByRole("dialog", { name: "Nueva cita" });
    expect(within(dialogo).getByLabelText("Día")).toHaveValue("2030-01-14");
    expect(within(dialogo).getByLabelText("Trabajadora")).toHaveTextContent("Sindi");
  });
});

describe("Una cita", () => {
  const abrirCitaDeLaura = async (usuaria) => {
    await usuaria.click(within(await columnaDe("Sindi")).getByRole("button", { name: /^10:00 a 10:45, Laura Pérez/ }));
    return screen.findByRole("dialog", { name: "Laura Pérez" });
  };

  it("enseña su detalle y el teléfono para llamar", async () => {
    const { usuaria } = abrirAgenda();

    const detalle = await abrirCitaDeLaura(usuaria);

    expect(within(detalle).getByText("Lunes, 14 de enero, de 10:00 a 10:45")).toBeInTheDocument();
    expect(within(detalle).getByText(/Semipermanente/)).toBeInTheDocument();
    expect(within(detalle).getByRole("link", { name: "Llamar al 600111222" })).toHaveAttribute("href", "tel:600111222");
  });

  it("lleva a la ficha de la clienta", async () => {
    const { usuaria } = abrirAgenda();

    const detalle = await abrirCitaDeLaura(usuaria);

    expect(within(detalle).getByRole("link", { name: "Ver la ficha de Laura Pérez" })).toHaveAttribute(
      "href",
      "/admin/clientes/1",
    );
  });

  it("se cancela tras confirmarlo y la agenda se actualiza", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCitaDeLaura(usuaria);
    const antes = pedidas.length;

    await usuaria.click(within(detalle).getByRole("button", { name: "Cancelar cita" }));
    expect(enviadas).toEqual([]);
    await usuaria.click(within(detalle).getByRole("button", { name: "Sí, cancelar cita" }));

    expect(await screen.findByText("Cita cancelada.")).toBeInTheDocument();
    expect(enviadas).toEqual([["PATCH citas/1/cancelar"]]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(pedidas.length).toBeGreaterThan(antes));
  });

  it("si no se puede cancelar, lo dice sin cerrar", async () => {
    server.use(
      http.patch("*/api/admin/citas/:id/cancelar", () =>
        HttpResponse.json({ message: "No se puede cancelar una cita que ya ha empezado." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCitaDeLaura(usuaria);

    await usuaria.click(within(detalle).getByRole("button", { name: "Cancelar cita" }));
    await usuaria.click(within(detalle).getByRole("button", { name: "Sí, cancelar cita" }));

    expect(await within(detalle).findByRole("alert")).toHaveTextContent("No se puede cancelar una cita que ya ha empezado.");
    expect(screen.getByRole("dialog", { name: "Laura Pérez" })).toBeInTheDocument();
  });

  it("se mueve a otra hora", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCitaDeLaura(usuaria);

    await usuaria.click(within(detalle).getByRole("button", { name: "Mover" }));
    const dialogo = await screen.findByRole("dialog", { name: "Mover cita" });
    expect(within(dialogo).getByText("Laura Pérez")).toBeInTheDocument();
    await elegirOpcion(usuaria, await within(dialogo).findByLabelText("Hora"), "11:00");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Mover a las 11:00" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        ["PUT citas/1", { idServicio: 10, idTrabajador: 3, fechaHoraInicio: "2030-01-14T11:00:00" }],
      ]),
    );
    expect(await screen.findByText("Cita movida.")).toBeInTheDocument();
  });

  it("al moverla, su hora sale elegida y se puede retrasar un cuarto de hora", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCitaDeLaura(usuaria);

    await usuaria.click(within(detalle).getByRole("button", { name: "Mover" }));
    const dialogo = await screen.findByRole("dialog", { name: "Mover cita" });
    expect(await within(dialogo).findByRole("button", { name: "Mover a las 10:00" })).toBeInTheDocument();
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Hora"), "10:15");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Mover a las 10:15" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        ["PUT citas/1", { idServicio: 10, idTrabajador: 3, fechaHoraInicio: "2030-01-14T10:15:00" }],
      ]),
    );
  });

  it("una cita que ya ha empezado no se mueve ni se cancela", async () => {
    vi.setSystemTime(new Date("2030-01-14T10:15:00"));
    const { usuaria } = abrirAgenda();

    const detalle = await abrirCitaDeLaura(usuaria);

    expect(within(detalle).queryByRole("button", { name: "Mover" })).not.toBeInTheDocument();
    expect(within(detalle).queryByRole("button", { name: "Cancelar cita" })).not.toBeInTheDocument();
  });
});

describe("Cobrar", () => {
  const abrirCobroDeLaura = async (usuaria) => {
    await usuaria.click(within(await columnaDe("Sindi")).getByRole("button", { name: /^10:00 a 10:45, Laura Pérez/ }));
    const detalle = await screen.findByRole("dialog", { name: "Laura Pérez" });
    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar" }));
    return detalle;
  };

  it("con el precio del servicio y el método elegido", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCobroDeLaura(usuaria);
    const antes = pedidas.length;

    expect(within(detalle).getByLabelText("Importe")).toHaveValue("20");
    await usuaria.click(within(detalle).getByRole("radio", { name: "Tarjeta" }));
    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar 20,00\u00a0€ con tarjeta" }));

    expect(await screen.findByText("Cobrado: 20,00 € con tarjeta.")).toBeInTheDocument();
    expect(enviadas).toEqual([["POST citas/1/cobro", { importe: 20, metodoPago: "TARJETA" }]]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(pedidas.length).toBeGreaterThan(antes));
  });

  it("con otro importe, escrito con coma", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCobroDeLaura(usuaria);

    await usuaria.clear(within(detalle).getByLabelText("Importe"));
    await usuaria.type(within(detalle).getByLabelText("Importe"), "17,5");
    expect(within(detalle).getByRole("button", { name: "Cobrar" })).toBeInTheDocument();
    await usuaria.click(within(detalle).getByRole("radio", { name: "Efectivo" }));
    expect(within(detalle).getByRole("button", { name: "Cobrar 17,50\u00a0€ en efectivo" })).toBeInTheDocument();
    await usuaria.type(within(detalle).getByLabelText("Importe"), "5");
    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar 17,55\u00a0€ en efectivo" }));

    await waitFor(() => expect(enviadas).toEqual([["POST citas/1/cobro", { importe: 17.55, metodoPago: "EFECTIVO" }]]));
  });

  it("sin método ni un importe válido, dice qué falta y no cobra", async () => {
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCobroDeLaura(usuaria);

    await usuaria.clear(within(detalle).getByLabelText("Importe"));
    await usuaria.type(within(detalle).getByLabelText("Importe"), "20,555");
    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar" }));

    expect(await within(detalle).findByText("Escribe el importe con dos decimales como mucho (17,50).")).toBeInTheDocument();
    expect(within(detalle).getByText("Elige cómo ha pagado.")).toBeInTheDocument();
    await usuaria.clear(within(detalle).getByLabelText("Importe"));
    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar" }));
    expect(await within(detalle).findByText("Escribe el importe.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("si el cobro falla, lo dice sin cerrar", async () => {
    server.use(
      http.post("*/api/admin/citas/:id/cobro", () =>
        HttpResponse.json({ message: "La cita ya está cobrada." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirAgenda();
    const detalle = await abrirCobroDeLaura(usuaria);
    await usuaria.click(within(detalle).getByRole("radio", { name: "Bizum" }));

    await usuaria.click(within(detalle).getByRole("button", { name: "Cobrar 20,00\u00a0€ con Bizum" }));

    expect(await within(detalle).findByRole("alert")).toHaveTextContent("La cita ya está cobrada.");
  });

  it("una cita cobrada enseña lo cobrado, y el cobro se puede anular", async () => {
    todo.citas.push({
      ...cita(3, "2030-01-14T08:00:00", "2030-01-14T08:45:00", ana, semipermanente, marta, "COMPLETADA"),
      cobro: { importe: 25, metodoPago: "BIZUM", fechaHora: "2030-01-14T08:50:00" },
    });
    const { usuaria } = abrirAgenda();
    await usuaria.click(within(await columnaDe("Marta")).getByRole("button", { name: /^08:00 a 08:45, Ana Ruiz/ }));
    const detalle = await screen.findByRole("dialog", { name: "Ana Ruiz" });

    expect(within(detalle).getByText("Cobrado 25,00 € con Bizum a las 08:50")).toBeInTheDocument();
    expect(within(detalle).queryByRole("button", { name: "Cobrar" })).not.toBeInTheDocument();
    await usuaria.click(within(detalle).getByRole("button", { name: "Anular cobro" }));
    expect(enviadas).toEqual([]);
    await usuaria.click(within(detalle).getByRole("button", { name: "Sí, anular cobro" }));

    expect(await screen.findByText("Cobro anulado.")).toBeInTheDocument();
    expect(enviadas).toEqual([["DELETE citas/3/cobro"]]);
  });
});

describe("«No vino»", () => {
  it("una cita que ya ha empezado se cobra o se marca «No vino», tras confirmarlo", async () => {
    vi.setSystemTime(new Date("2030-01-14T10:15:00"));
    const { usuaria } = abrirAgenda();
    await usuaria.click(within(await columnaDe("Sindi")).getByRole("button", { name: /^10:00 a 10:45, Laura Pérez/ }));
    const detalle = await screen.findByRole("dialog", { name: "Laura Pérez" });

    expect(within(detalle).getByRole("button", { name: "Cobrar" })).toBeInTheDocument();
    await usuaria.click(within(detalle).getByRole("button", { name: "No vino" }));
    expect(enviadas).toEqual([]);
    await usuaria.click(within(detalle).getByRole("button", { name: "Sí, no vino" }));

    expect(await screen.findByText("Marcada como «No vino».")).toBeInTheDocument();
    expect(enviadas).toEqual([["PATCH citas/1/no-presentada"]]);
  });

  it("una cita que aún no ha empezado no se marca «No vino»", async () => {
    const { usuaria } = abrirAgenda();
    await usuaria.click(within(await columnaDe("Sindi")).getByRole("button", { name: /^10:00 a 10:45, Laura Pérez/ }));
    const detalle = await screen.findByRole("dialog", { name: "Laura Pérez" });

    expect(within(detalle).queryByRole("button", { name: "No vino" })).not.toBeInTheDocument();
    expect(within(detalle).queryByRole("button", { name: "Deshacer «No vino»" })).not.toBeInTheDocument();
  });

  it("se puede deshacer", async () => {
    todo.citas.push(cita(3, "2030-01-14T08:00:00", "2030-01-14T08:45:00", ana, semipermanente, marta, "NO_PRESENTADA"));
    const { usuaria } = abrirAgenda();
    await usuaria.click(within(await columnaDe("Marta")).getByRole("button", { name: /^08:00 a 08:45, Ana Ruiz, Semipermanente, No vino/ }));
    const detalle = await screen.findByRole("dialog", { name: "Ana Ruiz" });
    expect(within(detalle).queryByRole("button", { name: /^Cobrar/ })).not.toBeInTheDocument();

    await usuaria.click(within(detalle).getByRole("button", { name: "Deshacer «No vino»" }));

    expect(await screen.findByText("«No vino» deshecho.")).toBeInTheDocument();
    expect(enviadas).toEqual([["DELETE citas/3/no-presentada"]]);
  });

  it("deja libre su hueco para otra clienta", async () => {
    vi.setSystemTime(new Date("2030-01-14T10:15:00"));
    todo.citas[0].estado = "NO_PRESENTADA";
    abrirAgenda();

    expect(
      await within(await columnaDe("Sindi")).findByRole("button", { name: "Hueco libre de 10:15 a 14:00 con Sindi" }),
    ).toBeInTheDocument();
  });

  it("si otra cita ya ocupa su hueco, no se deshace y se dice por qué", async () => {
    todo.citas.push(cita(3, "2030-01-14T08:00:00", "2030-01-14T08:45:00", ana, semipermanente, marta, "NO_PRESENTADA"));
    server.use(
      http.delete("*/api/admin/citas/:id/no-presentada", () =>
        HttpResponse.json({ message: "No se puede deshacer: otra cita ocupa ya ese horario." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirAgenda();
    await usuaria.click(within(await columnaDe("Marta")).getByRole("button", { name: /^08:00 a 08:45, Ana Ruiz/ }));
    const detalle = await screen.findByRole("dialog", { name: "Ana Ruiz" });

    await usuaria.click(within(detalle).getByRole("button", { name: "Deshacer «No vino»" }));

    expect(await within(detalle).findByRole("alert")).toHaveTextContent(
      "No se puede deshacer: otra cita ocupa ya ese horario.",
    );
  });
});

describe("Direcciones", () => {
  it("un día que no existe en la dirección enseña el de hoy", async () => {
    abrirAgenda("/admin/agenda?dia=2030-02-31");

    expect(await screen.findByRole("button", { name: "Lunes, 14 de enero" })).toBeInTheDocument();
    await waitFor(() => expect(pedidas).toContain("2030-01-14/2030-01-14"));
  });

  it("la antigua página de citas lleva a la agenda", async () => {
    const { router } = abrirAgenda("/admin/citas");

    expect(await columnaDe("Sindi")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/agenda");
  });
});
