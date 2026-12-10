import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// Hoy es el martes 15/01/2030 a las 10:00.
const AHORA = new Date("2030-01-15T10:00:00");

const sindi = { id: 3, nombre: "Sindi", apellidos: "García", activo: true, color: "ROSA", servicios: [10] };
const marta = { id: 4, nombre: "Marta", apellidos: "Ruiz", activo: true, color: "AGUA", servicios: [10] };

const cita = (id, inicio, cliente, servicio, trabajadora, extra = {}) => ({
  id,
  fechaHoraInicio: inicio,
  fechaHoraFin: inicio.slice(0, 11) + "23:00:00",
  estado: "CONFIRMADA",
  cliente: { id: id + 100, nombre: cliente, apellidos: "Pérez", telefono: "600000000" },
  servicio: { id: 10, nombre: servicio, precio: 20, duracionEnMinutos: 30 },
  trabajador: { id: trabajadora.id, nombre: trabajadora.nombre, apellidos: trabajadora.apellidos },
  cobro: null,
  ...extra,
});

let avisos;
let caja;
let agenda;
let pedidas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/avisos", () => HttpResponse.json(avisos)),
  http.get("*/api/admin/caja", ({ request }) => {
    pedidas.push(`caja ${new URL(request.url).searchParams.get("dia")}`);
    return HttpResponse.json(caja);
  }),
  http.get("*/api/admin/agenda", ({ request }) => {
    const p = new URL(request.url).searchParams;
    pedidas.push(`agenda ${p.get("desde")}/${p.get("hasta")}`);
    return HttpResponse.json(agenda);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  pedidas = [];
  avisos = { sinCerrar: [], sinHorario: [] };
  caja = {
    cobros: [
      cita(1, "2030-01-15T09:00:00", "Ana", "Retirada", sindi, {
        estado: "COMPLETADA",
        cobro: { importe: 15, metodoPago: "EFECTIVO", fechaHora: "2030-01-15T09:40:00" },
      }),
      cita(2, "2030-01-16T12:00:00", "Eva", "Pedicura", marta, {
        estado: "COMPLETADA",
        cobro: { importe: 20.5, metodoPago: "BIZUM", fechaHora: "2030-01-15T09:50:00" },
      }),
    ],
    totalesPorMetodo: { EFECTIVO: 15, TARJETA: 0, BIZUM: 20.5 },
    total: 35.5,
    porCobrar: [cita(3, "2030-01-15T09:30:00", "Rosa", "Manicura", marta)],
  };
  agenda = {
    trabajadoras: [sindi, marta],
    turnos: [],
    ausencias: [],
    cierres: [],
    citas: [
      cita(9, "2030-01-14T23:30:00", "Noa", "Manicura", sindi), // empezó ayer: ni de hoy ni de mañana
      cita(1, "2030-01-15T09:00:00", "Ana", "Retirada", sindi, { estado: "COMPLETADA" }),
      cita(3, "2030-01-15T09:30:00", "Rosa", "Manicura", marta),
      cita(4, "2030-01-15T10:00:00", "Lola", "Manicura", marta, { estado: "NO_PRESENTADA" }),
      cita(5, "2030-01-15T11:00:00", "Bea", "Semipermanente", sindi),
      cita(6, "2030-01-15T17:30:00", "Laura", "Uñas de gel", marta),
      cita(7, "2030-01-16T09:00:00", "Carla", "Pedicura", sindi),
      cita(2, "2030-01-16T12:00:00", "Eva", "Pedicura", marta, { estado: "COMPLETADA" }),
    ],
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const textos = (lista) => within(lista).getAllByRole("listitem").map((li) => li.textContent);
const cifra = async (nombre) =>
  textos(await screen.findByRole("list", { name: "Cifras de hoy" })).find((t) => t.startsWith(nombre));

describe("Panel: resumen", () => {
  it("dice qué día es y cuenta las citas de hoy, lo que queda, lo cobrado hoy y lo que falta por cobrar", async () => {
    abrirPanelAdmin("/admin");

    expect(await screen.findByRole("heading", { level: 1, name: "Hoy" })).toBeInTheDocument();
    expect(screen.getByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(await cifra("Citas")).toBe("Citas5quedan 2");
    expect(await cifra("Cobrado")).toBe("Cobrado35,50 €2 cobros");
    expect(await cifra("Por cobrar")).toBe("Por cobrar1cita ya empezada");
    expect(screen.getByRole("link", { name: "Ver la agenda de hoy" })).toHaveAttribute(
      "href",
      "/admin/agenda?dia=2030-01-15",
    );
    expect(screen.getByRole("link", { name: "Ir a la caja" })).toHaveAttribute("href", "/admin/caja?dia=2030-01-15");
    expect(pedidas).toEqual(expect.arrayContaining(["caja 2030-01-15", "agenda 2030-01-15/2030-01-16"]));
  });

  it("lista lo que queda de hoy y las citas de mañana, por hora y con quién", async () => {
    abrirPanelAdmin("/admin");

    expect(textos(await screen.findByRole("list", { name: "Lo que queda de hoy" }))).toEqual([
      "11:00Bea PérezSemipermanente, con Sindi",
      "17:30Laura PérezUñas de gel, con Marta",
    ]);
    expect(textos(screen.getByRole("list", { name: "Mañana" }))).toEqual([
      "09:00Carla PérezPedicura, con Sindi",
      "12:00Eva PérezPedicura, con Marta",
    ]);
    expect(screen.getByRole("link", { name: "Ver la agenda de mañana" })).toHaveAttribute(
      "href",
      "/admin/agenda?dia=2030-01-16",
    );
  });

  it("sin más citas hoy ni mañana, lo dice", async () => {
    agenda.citas = agenda.citas.filter((c) => c.fechaHoraInicio < "2030-01-15T10:00:00");
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("Hoy no quedan más citas.")).toBeInTheDocument();
    expect(screen.getByText("Mañana no hay citas.")).toBeInTheDocument();
  });

  it("sin nada pendiente, dice que todo está en orden", async () => {
    caja.porCobrar = [];
    abrirPanelAdmin("/admin");

    const atencion = await screen.findByRole("region", { name: "Requiere atención" });
    expect(within(atencion).getByText("Todo en orden: no hay nada pendiente.")).toBeInTheDocument();
  });

  it("avisa de las citas de días anteriores sin cerrar, con su día en la agenda", async () => {
    avisos.sinCerrar = [
      cita(20, "2029-12-20T16:00:00", "Ana", "Manicura", sindi),
      cita(21, "2030-01-14T17:00:00", "Bea", "Pedicura", marta),
    ];
    abrirPanelAdmin("/admin");

    const atencion = await screen.findByRole("region", { name: "Requiere atención" });
    expect(within(atencion).getByRole("heading", { name: "2 citas sin cerrar" })).toBeInTheDocument();
    const lista = within(atencion).getByRole("list", { name: "Citas sin cerrar" });
    expect(within(lista).getByRole("link", { name: "Jue 20 dic, 16:00 Ana Pérez Manicura, con Sindi" })).toHaveAttribute(
      "href",
      "/admin/agenda?dia=2029-12-20",
    );
    expect(within(lista).getByRole("link", { name: "Lun 14 ene, 17:00 Bea Pérez Pedicura, con Marta" })).toHaveAttribute(
      "href",
      "/admin/agenda?dia=2030-01-14",
    );
  });

  it("avisa de lo que queda por cobrar hoy, con enlace a la caja", async () => {
    abrirPanelAdmin("/admin");

    const atencion = await screen.findByRole("region", { name: "Requiere atención" });
    expect(within(atencion).getByRole("heading", { name: "1 cita de hoy por cobrar" })).toBeInTheDocument();
    expect(within(atencion).getByRole("link", { name: "Cobrar en la caja" })).toHaveAttribute(
      "href",
      "/admin/caja?dia=2030-01-15",
    );
  });

  it("avisa de quien puede recibir citas pero no tiene horario, con enlace a su horario", async () => {
    caja.porCobrar = [];
    avisos.sinHorario = [{ id: 7, nombre: "Bea", apellidos: "Gómez", activo: true, color: "OLIVA", servicios: [] }];
    abrirPanelAdmin("/admin");

    const atencion = await screen.findByRole("region", { name: "Requiere atención" });
    expect(within(atencion).getByRole("heading", { name: "Sin horario habitual" })).toBeInTheDocument();
    expect(within(atencion).getByText(/nadie podrá reservar con ellas/)).toBeInTheDocument();
    expect(within(atencion).getByRole("link", { name: "Ponerle horario a Bea Gómez" })).toHaveAttribute(
      "href",
      "/admin/horarios?trabajadora=7",
    );
  });

  it("dice quién falta hoy y mañana, y si cierra el salón", async () => {
    caja.porCobrar = [];
    agenda.ausencias = [
      {
        id: 1,
        fechaHoraInicio: "2030-01-15T00:00:00",
        fechaHoraFin: "2030-01-16T00:00:00",
        motivo: "Médico",
        tipo: "TRABAJADOR",
        trabajadorId: 4,
      },
    ];
    agenda.cierres = [
      {
        id: 2,
        fechaHoraInicio: "2030-01-16T15:00:00",
        fechaHoraFin: "2030-01-17T00:00:00",
        motivo: "Inventario",
        tipo: "GLOBAL",
        trabajadorId: null,
      },
    ];
    abrirPanelAdmin("/admin");

    const atencion = await screen.findByRole("region", { name: "Requiere atención" });
    expect(textos(within(atencion).getByRole("list", { name: "Faltas de hoy" }))).toEqual([
      "Marta Ruiz: Médico, todo el día",
    ]);
    expect(textos(within(atencion).getByRole("list", { name: "Faltas de mañana" }))).toEqual([
      "El salón cierra: Inventario, desde las 15:00",
    ]);
    expect(within(atencion).getByRole("link", { name: "Ver las ausencias" })).toHaveAttribute("href", "/admin/ausencias");
  });

  it("a las 00:30, hoy es el día del salón, no el anterior", async () => {
    vi.setSystemTime(new Date("2030-01-15T00:30:00"));
    abrirPanelAdmin("/admin");

    expect(await screen.findByRole("list", { name: "Lo que queda de hoy" })).toBeInTheDocument();
    expect(screen.getByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(pedidas).toEqual(expect.arrayContaining(["caja 2030-01-15", "agenda 2030-01-15/2030-01-16"]));
  });

  it("si falla la carga, lo dice y deja reintentar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let falla = true;
    server.use(
      http.get("*/api/admin/avisos", () =>
        falla ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(avisos),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("No se pudo cargar el resumen.")).toBeInTheDocument();
    falla = false;
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("list", { name: "Lo que queda de hoy" })).toBeInTheDocument();
  });
});
