import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// Lunes 14 de enero de 2030, a las 12:00.
const AHORA = new Date("2030-01-14T12:00:00");

const sindi = { id: 3, nombre: "Sindi", apellidos: "García" };
const laura = {
  id: 1,
  nombre: "Laura",
  apellidos: "Pérez",
  telefono: "600111222",
  email: "laura@example.com",
  notas: "Alérgica a la acetona.",
  tieneCuenta: false,
  role: "USER",
  ultimaVisita: "2030-01-04T10:00:00",
};
const cita = (id, inicio, servicio, estado, cobro = null) => ({
  id,
  fechaHoraInicio: inicio,
  fechaHoraFin: inicio,
  estado,
  cliente: { id: 1, nombre: "Laura", apellidos: "Pérez", telefono: "600111222" },
  servicio: { id: 10, nombre: servicio, precio: 20, duracionEnMinutos: 45 },
  trabajador: sindi,
  cobro,
});
const fichaDeLaura = {
  clienta: laura,
  gastado: 45.5,
  visitas: 3,
  noVino: 1,
  canceladas: 2,
  citas: [
    cita(5, "2030-01-16T10:00:00", "Semipermanente", "CONFIRMADA"),
    cita(6, "2030-01-12T10:00:00", "Pedicura", "CONFIRMADA"),
    cita(4, "2030-01-10T17:00:00", "Manicura", "NO_PRESENTADA"),
    cita(3, "2030-01-04T10:00:00", "Semipermanente", "COMPLETADA", {
      importe: 25.5,
      metodoPago: "TARJETA",
      fechaHora: "2030-01-04T10:50:00",
    }),
    cita(2, "2029-12-20T10:00:00", "Pedicura", "CANCELADA"),
  ],
};

let ficha;
let enviadas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/clientes/:id/ficha", ({ params }) => {
    if (ficha === "error") return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    if (params.id !== "1") {
      return HttpResponse.json({ message: `Clienta no encontrada con id: ${params.id}` }, { status: 404 });
    }
    return HttpResponse.json(ficha);
  }),
  http.put("*/api/admin/clientes/:id", async ({ request, params }) => {
    const datos = await request.json();
    enviadas.push([`PUT clientes/${params.id}`, datos]);
    ficha = { ...ficha, clienta: { ...ficha.clienta, ...datos } };
    return HttpResponse.json(ficha.clienta);
  }),
  http.delete("*/api/admin/clientes/:id", ({ params }) => {
    enviadas.push([`DELETE clientes/${params.id}`]);
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("*/api/admin/clientes", () => HttpResponse.json([])),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  ficha = fichaDeLaura;
  enviadas = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirFicha = (id = 1) => {
  const router = abrirPanelAdmin(`/admin/clientes/${id}`);
  return { router, usuaria: userEvent.setup() };
};

describe("Ficha de una clienta", () => {
  it("enseña sus datos y el resumen de sus citas", async () => {
    abrirFicha();

    expect(await screen.findByRole("heading", { level: 1, name: "Laura Pérez" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Llamar al 600111222" })).toHaveAttribute("href", "tel:600111222");
    expect(screen.getByText("laura@example.com")).toBeInTheDocument();
    expect(screen.getByText("Sin cuenta en la web")).toBeInTheDocument();
    const resumen = screen.getByRole("list", { name: "Resumen" });
    expect(within(resumen).getByText("Ha gastado").nextSibling).toHaveTextContent("45,50 €");
    expect(within(resumen).getByText("Visitas").nextSibling).toHaveTextContent("3");
    expect(within(resumen).getByText("Última visita").nextSibling).toHaveTextContent("4 ene 2030");
    expect(within(resumen).getByText("No vino").nextSibling).toHaveTextContent("1");
    expect(within(resumen).getByText("Canceladas").nextSibling).toHaveTextContent("2");
    expect(screen.getByRole("link", { name: "Todas las clientas" })).toHaveAttribute("href", "/admin/clientes");
  });

  it("separa las próximas citas del historial, y cada cita lleva a su día en la agenda", async () => {
    abrirFicha();

    const proximas = within(await screen.findByRole("region", { name: "Próximas citas" })).getAllByRole("listitem");
    expect(proximas.map((c) => c.textContent)).toEqual([
      expect.stringMatching(/Miércoles, 16 de enero de 2030, 10:00.*Semipermanente, con Sindi.*Confirmada/),
    ]);
    const historial = within(screen.getByRole("region", { name: "Historial" })).getAllByRole("listitem");
    expect(historial.map((c) => c.textContent)).toEqual([
      expect.stringMatching(/Sábado, 12 de enero de 2030, 10:00.*Pedicura.*Sin cobrar/),
      expect.stringMatching(/Jueves, 10 de enero de 2030, 17:00.*Manicura.*No vino/),
      expect.stringMatching(/Viernes, 4 de enero de 2030, 10:00.*Semipermanente.*Cobrado 25,50.€ con tarjeta/),
      expect.stringMatching(/Jueves, 20 de diciembre de 2029, 10:00.*Pedicura.*Cancelada/),
    ]);
    expect(within(historial[1]).getByRole("link", { name: /^Jueves, 10 de enero de 2030, 17:00/ })).toHaveAttribute(
      "href",
      "/admin/agenda?dia=2030-01-10",
    );
  });

  it("sin citas, lo dice", async () => {
    ficha = { ...fichaDeLaura, gastado: 0, visitas: 0, noVino: 0, canceladas: 0, citas: [], clienta: { ...laura, ultimaVisita: null } };
    abrirFicha();

    expect(await screen.findByText("Aún no tiene citas.")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Resumen" })).getByText("Última visita").nextSibling).toHaveTextContent(
      "Aún no ha venido",
    );
  });

  it("guarda las notas internas sin tocar sus datos", async () => {
    const { usuaria } = abrirFicha();
    const notas = await screen.findByLabelText("Notas internas");
    expect(notas).toHaveValue("Alérgica a la acetona.");

    await usuaria.clear(notas);
    await usuaria.type(notas, "Prefiere a Sindi.");
    await usuaria.click(screen.getByRole("button", { name: "Guardar notas" }));

    expect(await screen.findByText("Notas guardadas.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      [
        "PUT clientes/1",
        { nombre: "Laura", apellidos: "Pérez", telefono: "600111222", email: "laura@example.com", notas: "Prefiere a Sindi." },
      ],
    ]);
  });

  it("edita sus datos sin perder las notas", async () => {
    const { usuaria } = abrirFicha();
    await usuaria.click(await screen.findByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar a Laura Pérez" });
    expect(within(dialogo).getByLabelText("Teléfono")).toHaveValue("600111222");

    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "699000111");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Datos guardados.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      [
        "PUT clientes/1",
        { nombre: "Laura", apellidos: "Pérez", telefono: "699000111", email: "laura@example.com", notas: "Alérgica a la acetona." },
      ],
    ]);
    expect(await screen.findByRole("link", { name: "Llamar al 699000111" })).toBeInTheDocument();
  });

  it("se borra tras confirmarlo y se vuelve a la lista", async () => {
    const { router, usuaria } = abrirFicha();
    await usuaria.click(await screen.findByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog");

    await usuaria.click(within(dialogo).getByRole("button", { name: "Borrar clienta" }));
    expect(enviadas).toEqual([]);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Sí, borrar clienta" }));

    expect(await screen.findByText("Clienta borrada.")).toBeInTheDocument();
    expect(enviadas).toEqual([["DELETE clientes/1"]]);
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/clientes"));
  });

  it("si no se puede borrar (tiene citas), lo dice", async () => {
    server.use(
      http.delete("*/api/admin/clientes/:id", () =>
        HttpResponse.json({ message: "No se puede borrar una clienta con citas." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirFicha();
    await usuaria.click(await screen.findByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Borrar clienta" }));

    await usuaria.click(within(dialogo).getByRole("button", { name: "Sí, borrar clienta" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("No se puede borrar una clienta con citas.");
  });

  it("«Nueva cita» abre la agenda para reservarle", async () => {
    const { router, usuaria } = abrirFicha();

    await usuaria.click(await screen.findByRole("button", { name: "Nueva cita" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/agenda"));
    expect(router.state.location.state).toEqual({ nuevaCitaPara: 1 });
  });

  it("una clienta que no existe lo dice y lleva a la lista", async () => {
    abrirFicha(99);

    expect(await screen.findByRole("alert")).toHaveTextContent("Esta clienta no existe.");
    expect(screen.getByRole("link", { name: "Ver todas las clientas" })).toHaveAttribute("href", "/admin/clientes");
  });

  it("si no carga, lo dice y deja reintentarlo", async () => {
    ficha = "error";
    const { usuaria } = abrirFicha();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar la ficha.");
    ficha = fichaDeLaura;
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Laura Pérez" })).toBeInTheDocument();
  });
});
