import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../test/panelAdmin.jsx";

const cita = (id, fechaHoraInicio, cliente, servicio, trabajadora) => ({
  id,
  fechaHoraInicio,
  estado: "PENDIENTE",
  cliente: { id: id + 100, nombre: cliente, apellidos: "Pérez" },
  servicio: { id: 10, nombre: servicio },
  trabajador: { id: 3, nombre: trabajadora, apellidos: "García" },
});

let citas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/clientes", () => HttpResponse.json([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }])),
  http.get("*/api/admin/trabajadores", () =>
    HttpResponse.json([
      { id: 3, activo: true },
      { id: 4, activo: true },
      { id: 5, activo: false },
    ]),
  ),
  http.get("*/api/admin/citas", () => HttpResponse.json(citas)),
  http.get("*/api/admin/stats/citas-semanales", () =>
    HttpResponse.json([{ name: "Lun", Citas: 2 }]),
  ),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  citas = [
    cita(1, "2030-01-14T09:00:00", "Ana", "Retirada", "Sindi"),
    cita(2, "2030-01-14T17:30:00", "Laura", "Uñas de gel", "Marta"),
    cita(3, "2030-01-14T11:00:00", "Bea", "Semipermanente", "Sindi"),
    cita(4, "2030-01-15T10:00:00", "Eva", "Pedicura", "Sindi"),
    cita(5, "2030-01-13T23:30:00", "Rosa", "Manicura", "Marta"),
  ];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const indicador = async (titulo) =>
  (await screen.findByText(titulo)).parentElement.parentElement.textContent;

describe("Panel: resumen", () => {
  it("cuenta las clientas, las trabajadoras activas y las citas de hoy", async () => {
    abrirPanelAdmin("/admin");

    expect(await indicador("Total Clientes")).toBe("Total Clientes4");
    expect(await indicador("Trabajadores Activos")).toBe("Trabajadores Activos2");
    expect(await indicador("Citas para Hoy")).toBe("Citas para Hoy3");
  });

  it("lista las próximas citas de hoy por hora (sin las que ya han pasado)", async () => {
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("Bea Pérez")).toBeInTheDocument();
    expect(screen.getByText("Semipermanente con Sindi")).toBeInTheDocument();
    expect(screen.getByText("11:00")).toBeInTheDocument();
    expect(screen.getByText("Laura Pérez")).toBeInTheDocument();
    expect(screen.queryByText("Ana Pérez")).not.toBeInTheDocument();
    expect(screen.queryByText("Eva Pérez")).not.toBeInTheDocument();
    const horas = screen.getAllByText(/^\d\d:\d\d$/).map((hora) => hora.textContent);
    expect(horas).toEqual(["11:00", "17:30"]);
  });

  it("muestra como mucho cinco próximas citas", async () => {
    citas = [10, 11, 12, 13, 14, 15].map((hora, i) =>
      cita(20 + i, `2030-01-14T${hora + 1}:00:00`, `Clienta${i}`, "Retirada", "Sindi"),
    );
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("Clienta0 Pérez")).toBeInTheDocument();
    expect(screen.getByText("Clienta4 Pérez")).toBeInTheDocument();
    expect(screen.queryByText("Clienta5 Pérez")).not.toBeInTheDocument();
  });

  it("sin más citas hoy, lo dice", async () => {
    citas = [];
    abrirPanelAdmin("/admin");

    expect(await screen.findByText("No hay más citas programadas para hoy.")).toBeInTheDocument();
  });

  it("si falla la carga, muestra todo a cero", async () => {
    server.use(http.get("*/api/admin/citas", () => new HttpResponse(null, { status: 500 })));
    abrirPanelAdmin("/admin");

    expect(await indicador("Total Clientes")).toBe("Total Clientes0");
    expect(await indicador("Citas para Hoy")).toBe("Citas para Hoy0");
    expect(screen.getByText("No hay más citas programadas para hoy.")).toBeInTheDocument();
  });

  // CARACTERIZACIÓN — SOSPECHOSO: "hoy" sale de toISOString() (UTC). A las 00:30 de
  // Madrid, para el panel "hoy" todavía es ayer.
  it("caracteriza: a las 00:30, cuenta las citas de ayer como las de hoy", async () => {
    vi.setSystemTime(new Date("2030-01-14T00:30:00"));
    abrirPanelAdmin("/admin");

    expect(await indicador("Citas para Hoy")).toBe("Citas para Hoy1");
    expect(screen.getByText("No hay más citas programadas para hoy.")).toBeInTheDocument();
  });
});
