import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// "Hoy" es el lunes 14/01/2030 a las 10:00.

let equipo;
let cierres;
let ausencias; // id de trabajadora → ausencias
let enviadas;
let respuestaAlCrear;

const periodo = (id, inicio, fin, motivo, trabajadorId = null) => ({
  id,
  fechaHoraInicio: inicio,
  fechaHoraFin: fin,
  motivo,
  tipo: trabajadorId ? "TRABAJADOR" : "GLOBAL",
  trabajadorId,
});

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/trabajadores", () =>
    equipo === "error" ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(equipo),
  ),
  http.get("*/api/admin/bloqueos/globales", () => HttpResponse.json(cierres)),
  http.get("*/api/admin/bloqueos/trabajador/:id", ({ params }) => HttpResponse.json(ausencias[params.id] ?? [])),
  http.post("*/api/admin/bloqueos", async ({ request }) => {
    const cuerpo = await request.json();
    enviadas.push(["POST", cuerpo]);
    if (respuestaAlCrear) return respuestaAlCrear;
    const nuevo = { id: 99, ...cuerpo };
    if (cuerpo.trabajadorId) ausencias[cuerpo.trabajadorId] = [...(ausencias[cuerpo.trabajadorId] ?? []), nuevo];
    else cierres = [...cierres, nuevo];
    return HttpResponse.json(nuevo, { status: 201 });
  }),
  http.delete("*/api/admin/bloqueos/:id", ({ params }) => {
    enviadas.push(["DELETE", Number(params.id)]);
    cierres = cierres.filter((c) => c.id !== Number(params.id));
    for (const id of Object.keys(ausencias)) ausencias[id] = ausencias[id].filter((a) => a.id !== Number(params.id));
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  enviadas = [];
  respuestaAlCrear = null;
  equipo = [
    { id: 1, nombre: "Sindi", apellidos: "García", activo: true, color: "ROSA", servicios: [] },
    { id: 2, nombre: "Ana", apellidos: "López", activo: true, color: "SALVIA", servicios: [] },
    { id: 3, nombre: "Lucía", apellidos: "Martín", activo: false, color: "LAVANDA", servicios: [] },
  ];
  cierres = [
    periodo(1, "2030-12-25T00:00:00", "2030-12-26T00:00:00", "Navidad"),
    periodo(2, "2029-12-25T00:00:00", "2029-12-26T00:00:00", "Navidad del año pasado"),
  ];
  ausencias = {
    2: [
      periodo(3, "2030-02-03T00:00:00", "2030-02-08T00:00:00", "Vacaciones", 2),
      periodo(4, "2030-01-10T10:00:00", "2030-01-10T14:00:00", "Médico", 2),
    ],
    1: [periodo(5, "2030-01-14T16:00:00", "2030-01-14T18:00:00", "Recado", 1)],
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirAusencias = () => {
  const usuaria = userEvent.setup();
  abrirPanelAdmin("/admin/ausencias");
  return usuaria;
};

const filas = async (nombre) =>
  within(await screen.findByRole("list", { name: nombre }))
    .queryAllByRole("listitem")
    .map((li) => li.textContent);

const nueva = async (usuaria) => {
  await usuaria.click(await screen.findByRole("button", { name: "Nueva ausencia" }));
  return screen.findByRole("dialog", { name: "Nueva ausencia" });
};

describe("Panel: ausencias", () => {
  it("enseña los cierres del salón y las ausencias del equipo que aún no han acabado, por fecha", async () => {
    abrirAusencias();

    expect(await screen.findByRole("heading", { level: 1, name: "Ausencias" })).toBeInTheDocument();
    expect(await filas("Cierres del salón")).toEqual(["Navidad25 dic, todo el día"]);
    expect(await filas("Ausencias del equipo")).toEqual([
      "RecadoSindi García · 14 ene, de 16:00 a 18:00",
      "VacacionesAna López · Del 3 al 7 feb",
    ]);
  });

  it("«Ver también las pasadas» enseña las que ya acabaron", async () => {
    const usuaria = abrirAusencias();
    await filas("Cierres del salón");

    await usuaria.click(screen.getByRole("button", { name: "Ver también las pasadas" }));

    expect(screen.getByRole("button", { name: "Ver también las pasadas" })).toHaveAttribute("aria-pressed", "true");
    expect(await filas("Cierres del salón")).toEqual([
      "Navidad del año pasado25 dic 2029, todo el día",
      "Navidad25 dic, todo el día",
    ]);
    expect((await filas("Ausencias del equipo"))[0]).toBe("MédicoAna López · 10 ene, de 10:00 a 14:00");
  });

  it("si no hay ninguna, lo dice", async () => {
    cierres = [];
    ausencias = {};
    abrirAusencias();

    expect(await screen.findByText("No hay cierres próximos.")).toBeInTheDocument();
    expect(screen.getByText("No hay ausencias próximas.")).toBeInTheDocument();
  });

  it("registra la ausencia de una trabajadora, de días enteros", async () => {
    const usuaria = abrirAusencias();
    const dialogo = await nueva(usuaria);

    expect(within(dialogo).queryByRole("radio", { name: "Lucía Martín" })).not.toBeInTheDocument();
    await usuaria.click(within(dialogo).getByRole("radio", { name: "Ana López" }));
    const hasta = within(dialogo).getByLabelText("Hasta");
    await usuaria.clear(hasta);
    await usuaria.type(hasta, "2030-01-16");
    await usuaria.type(within(dialogo).getByLabelText("Motivo"), "  Curso  ");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar ausencia" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(enviadas).toEqual([
      [
        "POST",
        {
          tipo: "TRABAJADOR",
          trabajadorId: 2,
          fechaHoraInicio: "2030-01-14T00:00:00",
          fechaHoraFin: "2030-01-17T00:00:00",
          motivo: "Curso",
        },
      ],
    ]);
    expect(await screen.findByText("Ausencia guardada.")).toBeInTheDocument();
    await waitFor(async () => expect(await filas("Ausencias del equipo")).toContain("CursoAna López · Del 14 al 16 ene"));
  });

  it("registra un cierre de todo el salón, de unas horas", async () => {
    const usuaria = abrirAusencias();
    const dialogo = await nueva(usuaria);

    await usuaria.click(within(dialogo).getByRole("radio", { name: "Todo el salón" }));
    await usuaria.click(within(dialogo).getByRole("switch", { name: "Todo el día" }));
    const fin = within(dialogo).getByLabelText("Hora de fin");
    await usuaria.clear(fin);
    await usuaria.type(fin, "13:30");
    await usuaria.type(within(dialogo).getByLabelText("Motivo"), "Inventario");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar ausencia" }));

    await waitFor(() =>
      expect(enviadas).toEqual([
        [
          "POST",
          {
            tipo: "GLOBAL",
            trabajadorId: null,
            fechaHoraInicio: "2030-01-14T10:00:00",
            fechaHoraFin: "2030-01-14T13:30:00",
            motivo: "Inventario",
          },
        ],
      ]),
    );
    expect(await screen.findByText("Cierre guardado.")).toBeInTheDocument();
  });

  it("no guarda sin quién ni motivo, ni si acaba antes de empezar", async () => {
    const usuaria = abrirAusencias();
    const dialogo = await nueva(usuaria);

    const hasta = within(dialogo).getByLabelText("Hasta");
    await usuaria.clear(hasta);
    await usuaria.type(hasta, "2030-01-13");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar ausencia" }));

    expect(await within(dialogo).findByText("Elige quién falta.")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Motivo")).toHaveAccessibleDescription("Escribe el motivo.");
    expect(within(dialogo).getByLabelText("Hasta")).toHaveAccessibleDescription("Tiene que acabar después de empezar.");
    expect(enviadas).toEqual([]);
  });

  it("si deja citas fuera (409), lo dice y no cierra el diálogo", async () => {
    respuestaAlCrear = HttpResponse.json(
      { message: "La ausencia se solapa con citas existentes. Muévelas o cancélalas antes." },
      { status: 409 },
    );
    const usuaria = abrirAusencias();
    const dialogo = await nueva(usuaria);

    await usuaria.click(within(dialogo).getByRole("radio", { name: "Sindi García" }));
    await usuaria.type(within(dialogo).getByLabelText("Motivo"), "Médico");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar ausencia" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(
      "La ausencia se solapa con citas existentes. Muévelas o cancélalas antes.",
    );
  });

  // Antes salía de toISOString() (UTC): entre las 00:00 y la 01:00 (02:00 en verano) proponía el día anterior.
  it("empieza hoy en el salón, también a las 00:30", async () => {
    vi.setSystemTime(new Date("2030-01-14T00:30:00"));
    const usuaria = abrirAusencias();
    const dialogo = await nueva(usuaria);

    expect(within(dialogo).getByLabelText("Desde")).toHaveValue("2030-01-14");
    expect(within(dialogo).getByLabelText("Hasta")).toHaveValue("2030-01-14");
  });

  it("borra una ausencia tras confirmarlo, y no la borra si se cancela", async () => {
    const usuaria = abrirAusencias();
    await filas("Ausencias del equipo");

    await usuaria.click(screen.getByRole("button", { name: "Borrar «Vacaciones» de Ana López, del 3 al 7 feb" }));
    const confirmar = await screen.findByRole("alertdialog", { name: "¿Borrar «Vacaciones»?" });
    await usuaria.click(within(confirmar).getByRole("button", { name: "Volver" }));
    expect(enviadas).toEqual([]);

    await usuaria.click(screen.getByRole("button", { name: "Borrar «Vacaciones» de Ana López, del 3 al 7 feb" }));
    await usuaria.click(
      within(await screen.findByRole("alertdialog", { name: "¿Borrar «Vacaciones»?" })).getByRole("button", {
        name: "Sí, borrar",
      }),
    );

    await waitFor(() => expect(enviadas).toEqual([["DELETE", 3]]));
    expect(await screen.findByText("Ausencia borrada.")).toBeInTheDocument();
    await waitFor(async () => expect(await filas("Ausencias del equipo")).toHaveLength(1));
  });

  it("borra un cierre del salón", async () => {
    const usuaria = abrirAusencias();
    await filas("Cierres del salón");

    await usuaria.click(screen.getByRole("button", { name: "Borrar «Navidad» del salón, 25 dic, todo el día" }));
    await usuaria.click(
      within(await screen.findByRole("alertdialog", { name: "¿Borrar «Navidad»?" })).getByRole("button", {
        name: "Sí, borrar",
      }),
    );

    await waitFor(() => expect(enviadas).toEqual([["DELETE", 1]]));
    expect(await screen.findByText("Cierre borrado.")).toBeInTheDocument();
  });

  it("si no se pueden cargar, lo dice", async () => {
    equipo = "error";
    abrirAusencias();

    expect(await screen.findByText("No se pudieron cargar las ausencias.")).toBeInTheDocument();
  });
});
