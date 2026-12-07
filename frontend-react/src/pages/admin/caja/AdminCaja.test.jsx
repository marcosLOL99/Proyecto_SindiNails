import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// Lunes 14 de enero de 2030, a las 19:00.
const AHORA = new Date("2030-01-14T19:00:00");

const persona = (id, nombre, apellidos) => ({ id, nombre, apellidos });
const cita = (id, inicio, cliente, servicio, precio, cobro = null) => ({
  id,
  fechaHoraInicio: inicio,
  fechaHoraFin: inicio,
  estado: cobro ? "COMPLETADA" : "CONFIRMADA",
  cliente,
  servicio: { id: 10 + id, nombre: servicio, precio, duracionEnMinutos: 45 },
  trabajador: persona(3, "Sindi", "García"),
  cobro,
});

const cajaDelLunes = {
  cobros: [
    cita(1, "2030-01-14T10:00:00", persona(1, "Laura", "Pérez"), "Semipermanente", 20, {
      importe: 20,
      metodoPago: "TARJETA",
      fechaHora: "2030-01-14T10:50:00",
    }),
    cita(2, "2030-01-14T12:00:00", persona(2, "Rocío", "Sánchez"), "Manicura", 15, {
      importe: 14,
      metodoPago: "EFECTIVO",
      fechaHora: "2030-01-14T12:40:00",
    }),
  ],
  totalesPorMetodo: { EFECTIVO: 14.0, TARJETA: 20.0, BIZUM: 0 },
  total: 34.0,
  porCobrar: [cita(3, "2030-01-14T17:30:00", persona(4, "Marta", "López"), "Pedicura", 30)],
};
const cajaVacia = { cobros: [], totalesPorMetodo: { EFECTIVO: 0, TARJETA: 0, BIZUM: 0 }, total: 0, porCobrar: [] };

let cajas;
let pedidas;
let enviadas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/caja", ({ request }) => {
    const dia = new URL(request.url).searchParams.get("dia");
    pedidas.push(dia);
    if (cajas === "error") {
      return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    }
    return HttpResponse.json(cajas[dia] ?? cajaVacia);
  }),
  http.post("*/api/admin/citas/:id/cobro", async ({ request, params }) => {
    enviadas.push([`POST citas/${params.id}/cobro`, await request.json()]);
    return HttpResponse.json({});
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  cajas = { "2030-01-14": cajaDelLunes };
  pedidas = [];
  enviadas = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirCaja = (ruta = "/admin/caja") => {
  const router = abrirPanelAdmin(ruta);
  return { router, usuaria: userEvent.setup() };
};

const totales = () => screen.findByRole("table", { name: "Totales del día" });

describe("Caja del día", () => {
  it("enseña los cobros de hoy, en el orden en que se cobraron, y los totales por método", async () => {
    abrirCaja();

    expect(await screen.findByRole("heading", { level: 1, name: "Caja" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lunes, 14 de enero" })).toBeInTheDocument();
    const cobros = within(await screen.findByRole("list", { name: "Cobros" })).getAllByRole("listitem");
    expect(cobros.map((c) => c.textContent)).toEqual([
      expect.stringMatching(/^10:50.*Laura Pérez.*Semipermanente.*Sindi.*20,00.*Tarjeta/),
      expect.stringMatching(/^12:40.*Rocío Sánchez.*Manicura.*Sindi.*14,00.*Efectivo/),
    ]);
    const tabla = await totales();
    expect(within(tabla).getByRole("row", { name: "Efectivo 14,00\u00a0€" })).toBeInTheDocument();
    expect(within(tabla).getByRole("row", { name: "Tarjeta 20,00\u00a0€" })).toBeInTheDocument();
    expect(within(tabla).getByRole("row", { name: "Bizum 0,00\u00a0€" })).toBeInTheDocument();
    expect(within(tabla).getByRole("row", { name: "Total (2 cobros) 34,00\u00a0€" })).toBeInTheDocument();
    expect(pedidas).toContain("2030-01-14");
  });

  it("un día sin cobros lo dice y suma cero", async () => {
    abrirCaja("/admin/caja?dia=2030-01-10");

    expect(await screen.findByText("Este día no hay cobros.")).toBeInTheDocument();
    expect(within(await totales()).getByRole("row", { name: "Total (0 cobros) 0,00\u00a0€" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Por cobrar/ })).not.toBeInTheDocument();
  });

  it("se pasa de un día a otro, y el día queda en la dirección", async () => {
    const { router, usuaria } = abrirCaja();

    await usuaria.click(await screen.findByRole("button", { name: "Día anterior" }));

    expect(await screen.findByRole("button", { name: "Domingo, 13 de enero" })).toBeInTheDocument();
    expect(await screen.findByText("Este día no hay cobros.")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?dia=2030-01-13");
    expect(pedidas).toContain("2030-01-13");
  });

  it("la caja de un día que llega tarde no se enseña en otro", async () => {
    let soltar;
    const retenida = new Promise((resolver) => (soltar = resolver));
    server.use(
      http.get("*/api/admin/caja", async ({ request }) => {
        const dia = new URL(request.url).searchParams.get("dia");
        if (dia === "2030-01-14") await retenida;
        return HttpResponse.json(cajas[dia] ?? cajaVacia);
      }),
    );
    const { usuaria } = abrirCaja();

    await usuaria.click(await screen.findByRole("button", { name: "Día anterior" }));
    expect(await screen.findByText("Este día no hay cobros.")).toBeInTheDocument();
    soltar();

    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText("Este día no hay cobros.")).toBeInTheDocument();
    expect(screen.queryByText("Laura Pérez")).not.toBeInTheDocument();
  });

  it("mientras carga otro día, no enseña los cobros del anterior", async () => {
    server.use(
      http.get("*/api/admin/caja", async ({ request }) => {
        const dia = new URL(request.url).searchParams.get("dia");
        if (dia !== "2030-01-14") await new Promise(() => {});
        return HttpResponse.json(cajas[dia]);
      }),
    );
    const { usuaria } = abrirCaja();
    expect(await screen.findByText("Laura Pérez")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Día anterior" }));

    expect(await screen.findByText("Cargando la caja…")).toBeInTheDocument();
    expect(screen.queryByText("Laura Pérez")).not.toBeInTheDocument();
  });

  it("un día que no existe en la dirección enseña el de hoy", async () => {
    abrirCaja("/admin/caja?dia=2030-02-31");

    expect(await screen.findByRole("button", { name: "Lunes, 14 de enero" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Cobros" })).toBeInTheDocument();
  });

  it("si no carga, lo dice y deja reintentarlo", async () => {
    cajas = "error";
    const { usuaria } = abrirCaja();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar la caja.");
    cajas = { "2030-01-14": cajaDelLunes };
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("list", { name: "Cobros" })).toBeInTheDocument();
  });
});

describe("Por cobrar", () => {
  it("lista las citas ya empezadas sin cobrar, y cada una se cobra desde aquí", async () => {
    const { usuaria } = abrirCaja();

    expect(await screen.findByRole("heading", { name: "Por cobrar (1)" })).toBeInTheDocument();
    await usuaria.click(screen.getByRole("button", { name: "Cobrar a Marta López, de las 17:30" }));
    const dialogo = await screen.findByRole("dialog", { name: "Cobrar a Marta López" });
    expect(within(dialogo).getByLabelText("Importe")).toHaveValue("30");
    const antes = pedidas.length;
    await usuaria.click(within(dialogo).getByRole("radio", { name: "Efectivo" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: /^Cobrar 30,00.€ en efectivo$/ }));

    expect(await screen.findByText("Cobrado: 30,00 € en efectivo.")).toBeInTheDocument();
    expect(enviadas).toEqual([["POST citas/3/cobro", { importe: 30, metodoPago: "EFECTIVO" }]]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(pedidas.length).toBeGreaterThan(antes));
  });
});
