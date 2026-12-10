import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { addDays, format, parseISO } from "date-fns";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// "Hoy" es el miércoles 16/01/2030 a las 10:00: la semana va del lunes 14 al domingo 20.

const partido = (dia) => [
  { dia, horaInicio: "10:00:00", horaFin: "14:00:00" },
  { dia, horaInicio: "16:00:00", horaFin: "20:00:00" },
];
const DE_LUNES_A_VIERNES = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
const CLAVES = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

let equipo;
let horarios; // id → { tramos }
let cambiados; // "id|fecha" → tramos
let enviadas;
let retenerHorarioDe; // id cuyo horario no responde hasta que se resuelva
let fallaElHorario;
let fallanLosDias;
let soltar;
let retenerVolver; // si es true, «Volver al habitual» no responde hasta que se resuelva soltarVolver
let soltarVolver;

const tramosDelDia = (id, fecha) => {
  const cambio = cambiados[`${id}|${fecha}`];
  if (cambio) return { tramos: cambio, cambiado: true };
  const dia = CLAVES[parseISO(fecha).getDay()];
  return {
    tramos: horarios[id].tramos.filter((t) => t.dia === dia).map(({ horaInicio, horaFin }) => ({ horaInicio, horaFin })),
    cambiado: false,
  };
};

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/trabajadores", () =>
    equipo === "error" ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(equipo),
  ),
  http.get("*/api/admin/trabajadores/:id/horario", async ({ params }) => {
    if (fallaElHorario) return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    if (retenerHorarioDe === params.id) await new Promise((r) => (soltar = r));
    return HttpResponse.json(horarios[params.id]);
  }),
  http.put("*/api/admin/trabajadores/:id/horario", async ({ request, params }) => {
    const cuerpo = await request.json();
    enviadas.push([`PUT horario ${params.id}`, cuerpo]);
    if (cuerpo.tramos.some((t) => t.horaFin === "13:00")) {
      return HttpResponse.json(
        { message: "Hay citas que quedarían fuera del horario: el 22/01 a las 18:00. Muévelas o cancélalas antes." },
        { status: 409 },
      );
    }
    horarios[params.id] = {
      tramos: cuerpo.tramos.map((t) => ({ ...t, horaInicio: `${t.horaInicio}:00`, horaFin: `${t.horaFin}:00` })),
    };
    return HttpResponse.json(horarios[params.id]);
  }),
  http.get("*/api/admin/trabajadores/:id/dias", ({ request, params }) => {
    if (fallanLosDias) return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    const url = new URL(request.url);
    enviadas.push([`GET dias ${params.id}`, `${url.searchParams.get("desde")}/${url.searchParams.get("hasta")}`]);
    const dias = [];
    for (let d = parseISO(url.searchParams.get("desde")); d <= parseISO(url.searchParams.get("hasta")); d = addDays(d, 1)) {
      const fecha = format(d, "yyyy-MM-dd");
      dias.push({ fecha, ...tramosDelDia(params.id, fecha) });
    }
    return HttpResponse.json(dias);
  }),
  http.put("*/api/admin/trabajadores/:id/dias/:fecha", async ({ request, params }) => {
    const cuerpo = await request.json();
    enviadas.push([`PUT dia ${params.id} ${params.fecha}`, cuerpo]);
    cambiados[`${params.id}|${params.fecha}`] = cuerpo.tramos.map((t) => ({
      horaInicio: `${t.horaInicio}:00`,
      horaFin: `${t.horaFin}:00`,
    }));
    return HttpResponse.json({ fecha: params.fecha, ...tramosDelDia(params.id, params.fecha) });
  }),
  http.delete("*/api/admin/trabajadores/:id/dias/:fecha", async ({ params }) => {
    enviadas.push([`DELETE dia ${params.id} ${params.fecha}`]);
    if (retenerVolver) await new Promise((r) => (soltarVolver = r));
    delete cambiados[`${params.id}|${params.fecha}`];
    return HttpResponse.json({ fecha: params.fecha, ...tramosDelDia(params.id, params.fecha) });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-16T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  enviadas = [];
  retenerHorarioDe = null;
  retenerVolver = false;
  fallaElHorario = false;
  fallanLosDias = false;
  equipo = [
    { id: 1, nombre: "Sindi", apellidos: "García", activo: true, color: "ROSA", servicios: [] },
    { id: 2, nombre: "Ana", apellidos: "López", activo: true, color: "SALVIA", servicios: [] },
    { id: 3, nombre: "Lucía", apellidos: "Martín", activo: false, color: "LAVANDA", servicios: [] },
  ];
  horarios = {
    1: { tramos: [...DE_LUNES_A_VIERNES.flatMap(partido), { dia: "SATURDAY", horaInicio: "10:00:00", horaFin: "14:00:00" }] },
    2: { tramos: [{ dia: "TUESDAY", horaInicio: "09:00:00", horaFin: "15:00:00" }] },
  };
  cambiados = { "1|2030-01-17": [{ horaInicio: "12:00:00", horaFin: "15:00:00" }] };
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirHorarios = (ruta = "/admin/horarios") => {
  const usuaria = userEvent.setup();
  const router = abrirPanelAdmin(ruta);
  return { usuaria, router };
};

// "Lunes: 10:00–14:00 · 16:00–20:00", fila a fila.
const horarioHabitual = async () =>
  within(await screen.findByRole("list", { name: "Horario habitual" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

const dias = async () =>
  within(await screen.findByRole("list", { name: "Días de la semana" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

const diaCon = async (texto) =>
  within(await screen.findByRole("list", { name: "Días de la semana" }))
    .getAllByRole("listitem")
    .find((li) => li.textContent.includes(texto));

describe("Panel: horarios", () => {
  it("muestra el horario habitual de la primera trabajadora activa y sus días de esta semana", async () => {
    abrirHorarios();

    expect(await screen.findByRole("heading", { level: 1, name: "Horarios" })).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: "Sindi García" })).toBeChecked();
    expect(screen.queryByRole("radio", { name: "Lucía Martín" })).not.toBeInTheDocument();
    expect(await horarioHabitual()).toEqual([
      "Lunes10:00–14:00 · 16:00–20:00",
      "Martes10:00–14:00 · 16:00–20:00",
      "Miércoles10:00–14:00 · 16:00–20:00",
      "Jueves10:00–14:00 · 16:00–20:00",
      "Viernes10:00–14:00 · 16:00–20:00",
      "Sábado10:00–14:00",
      "DomingoLibre",
    ]);
    const semana = await dias();
    expect(semana).toHaveLength(7);
    expect(semana[0]).toContain("Lunes 14 de enero");
    expect(semana[2]).toContain("Hoy");
    expect(semana[3]).toMatch(/Jueves 17 de enero.*12:00–15:00.*Cambiado/);
    expect(semana[6]).toMatch(/Domingo 20 de enero.*Libre/);
  });

  it("al elegir otra trabajadora, muestra su horario y sus días, aunque las de la anterior lleguen tarde", async () => {
    retenerHorarioDe = "1";
    const { usuaria } = abrirHorarios();

    await usuaria.click(await screen.findByRole("radio", { name: "Ana López" }));

    expect((await horarioHabitual())[1]).toBe("Martes09:00–15:00");
    soltar();
    await waitFor(() => expect(enviadas).toContainEqual(["GET dias 2", "2030-01-14/2030-01-20"]));
    expect((await horarioHabitual())[0]).toBe("LunesLibre");
    expect((await dias())[1]).toContain("09:00–15:00");
  });

  it("pasa de semana en semana", async () => {
    const { usuaria } = abrirHorarios();
    await dias();

    await usuaria.click(screen.getByRole("button", { name: "Semana siguiente" }));

    await waitFor(async () => expect((await dias())[0]).toContain("Lunes 21 de enero"));
    expect(enviadas).toContainEqual(["GET dias 1", "2030-01-21/2030-01-27"]);
  });

  it("edita el horario habitual: añade y quita tramos, lo guarda y rehace los días", async () => {
    const { usuaria } = abrirHorarios();
    await horarioHabitual();

    await usuaria.click(screen.getByRole("button", { name: "Editar horario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Horario de Sindi García" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Quitar tramo 2 del lunes" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Añadir tramo al domingo" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar horario" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const enviado = enviadas.find(([q]) => q === "PUT horario 1")[1].tramos;
    expect(enviado.filter((t) => t.dia === "MONDAY")).toEqual([{ dia: "MONDAY", horaInicio: "10:00", horaFin: "14:00" }]);
    expect(enviado.filter((t) => t.dia === "SUNDAY")).toEqual([{ dia: "SUNDAY", horaInicio: "10:00", horaFin: "14:00" }]);
    expect(enviado).toHaveLength(11);
    expect(await screen.findByText("Horario guardado.")).toBeInTheDocument();
    expect((await horarioHabitual())[0]).toBe("Lunes10:00–14:00");
    await waitFor(async () => expect((await dias())[0]).toMatch(/Lunes 14 de enero10:00–14:00/));
  });

  it("copia el lunes a los demás días que trabaja", async () => {
    horarios[1] = { tramos: [{ dia: "MONDAY", horaInicio: "09:00:00", horaFin: "17:00:00" }, ...partido("WEDNESDAY")] };
    const { usuaria } = abrirHorarios();
    await horarioHabitual();

    await usuaria.click(screen.getByRole("button", { name: "Editar horario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Horario de Sindi García" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Copiar el lunes a los demás días que trabaja" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar horario" }));

    await waitFor(() => expect(enviadas.some(([q]) => q === "PUT horario 1")).toBe(true));
    expect(enviadas.find(([q]) => q === "PUT horario 1")[1].tramos).toEqual([
      { dia: "MONDAY", horaInicio: "09:00", horaFin: "17:00" },
      { dia: "WEDNESDAY", horaInicio: "09:00", horaFin: "17:00" },
    ]);
  });

  it("con el lunes libre no ofrece copiarlo (dejaría libres los demás días)", async () => {
    horarios[1] = { tramos: partido("WEDNESDAY") };
    const { usuaria } = abrirHorarios();
    await horarioHabitual();

    await usuaria.click(screen.getByRole("button", { name: "Editar horario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Horario de Sindi García" });
    const copiar = { name: "Copiar el lunes a los demás días que trabaja" };
    expect(within(dialogo).queryByRole("button", copiar)).not.toBeInTheDocument();

    await usuaria.click(within(dialogo).getByRole("button", { name: "Añadir tramo al lunes" }));
    expect(within(dialogo).getByRole("button", copiar)).toBeInTheDocument();
  });

  it("no guarda tramos que acaban antes de empezar o que se pisan, y lo dice junto a cada uno", async () => {
    const { usuaria } = abrirHorarios();
    await horarioHabitual();

    await usuaria.click(screen.getByRole("button", { name: "Editar horario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Horario de Sindi García" });
    const finDelPrimero = within(dialogo).getByLabelText("Hasta (lunes, tramo 1)");
    await usuaria.clear(finDelPrimero);
    await usuaria.type(finDelPrimero, "09:00");
    const inicioDelSegundo = within(dialogo).getByLabelText("Desde (martes, tramo 2)");
    await usuaria.clear(inicioDelSegundo);
    await usuaria.type(inicioDelSegundo, "13:00");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar horario" }));

    expect(await within(dialogo).findByText("Tiene que acabar después de empezar.")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Desde (martes, tramo 2)")).toHaveAccessibleDescription(
      "Se solapa con otro tramo del día.",
    );
    expect(enviadas.some(([q]) => q.startsWith("PUT"))).toBe(false);
  });

  it("si el horario nuevo deja citas fuera (409), lo dice y no cierra el diálogo", async () => {
    const { usuaria } = abrirHorarios();
    await horarioHabitual();

    await usuaria.click(screen.getByRole("button", { name: "Editar horario" }));
    const dialogo = await screen.findByRole("dialog", { name: "Horario de Sindi García" });
    const fin = within(dialogo).getByLabelText("Hasta (martes, tramo 1)");
    await usuaria.clear(fin);
    await usuaria.type(fin, "13:00");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar horario" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(
      "Hay citas que quedarían fuera del horario: el 22/01 a las 18:00. Muévelas o cancélalas antes.",
    );
    expect(screen.getByRole("dialog", { name: "Horario de Sindi García" })).toBeInTheDocument();
  });

  it("cambia un día a mano", async () => {
    const { usuaria } = abrirHorarios();
    const viernes = await diaCon("Viernes 18");

    await usuaria.click(within(viernes).getByRole("button", { name: "Cambiar el viernes 18 de enero" }));
    const dialogo = await screen.findByRole("dialog", { name: "Cambiar el viernes 18 de enero" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Quitar tramo 1 del viernes 18 de enero" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar día" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(enviadas).toContainEqual([
      "PUT dia 1 2030-01-18",
      { tramos: [{ horaInicio: "16:00", horaFin: "20:00" }] },
    ]);
    expect(await screen.findByText("Día cambiado.")).toBeInTheDocument();
    await waitFor(async () => expect(await diaCon("Viernes 18")).toHaveTextContent(/16:00–20:00Cambiado/));
  });

  it("«No trabaja ese día» deja el día libre", async () => {
    const { usuaria } = abrirHorarios();
    const viernes = await diaCon("Viernes 18");

    await usuaria.click(within(viernes).getByRole("button", { name: "Cambiar el viernes 18 de enero" }));
    const dialogo = await screen.findByRole("dialog", { name: "Cambiar el viernes 18 de enero" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "No trabaja ese día" }));
    expect(within(dialogo).getByText("Ese día no trabaja.")).toBeInTheDocument();
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar día" }));

    await waitFor(() => expect(enviadas).toContainEqual(["PUT dia 1 2030-01-18", { tramos: [] }]));
  });

  it("un día cambiado vuelve a su horario habitual", async () => {
    const { usuaria } = abrirHorarios();
    const jueves = await diaCon("Jueves 17");

    await usuaria.click(within(jueves).getByRole("button", { name: "Volver al habitual el jueves 17 de enero" }));

    await waitFor(() => expect(enviadas).toContainEqual(["DELETE dia 1 2030-01-17"]));
    expect(await screen.findByText("El día vuelve a su horario habitual.")).toBeInTheDocument();
    await waitFor(async () => expect(await diaCon("Jueves 17")).not.toHaveTextContent("Cambiado"));
    expect(await diaCon("Jueves 17")).toHaveTextContent("10:00–14:00 · 16:00–20:00");
  });

  it("mientras vuelve al horario habitual, no deja pulsarlo otra vez", async () => {
    retenerVolver = true;
    const { usuaria } = abrirHorarios();
    const volver = within(await diaCon("Jueves 17")).getByRole("button", { name: "Volver al habitual el jueves 17 de enero" });

    await usuaria.click(volver);
    await waitFor(() => expect(volver).toBeDisabled());
    await usuaria.click(volver);
    soltarVolver();

    expect(await screen.findByText("El día vuelve a su horario habitual.")).toBeInTheDocument();
    expect(enviadas.filter(([q]) => q.startsWith("DELETE"))).toHaveLength(1);
  });

  it("la trabajadora y la semana van en la dirección, así se vuelve al mismo sitio", async () => {
    const { usuaria, router } = abrirHorarios("/admin/horarios?trabajadora=2&semana=2030-01-23");

    expect(await screen.findByRole("radio", { name: "Ana López" })).toBeChecked();
    await waitFor(async () => expect((await dias())[0]).toContain("Lunes 21 de enero"));
    expect(enviadas).toContainEqual(["GET dias 2", "2030-01-21/2030-01-27"]);

    await usuaria.click(screen.getByRole("radio", { name: "Sindi García" }));
    await usuaria.click(screen.getByRole("button", { name: "Semana siguiente" }));

    await waitFor(() => expect(router.state.location.search).toBe("?trabajadora=1&semana=2030-01-28"));
    await waitFor(() => expect(enviadas).toContainEqual(["GET dias 1", "2030-01-28/2030-02-03"]));
  });

  it("con una trabajadora o una semana que no valen en la dirección, abre la primera y esta semana", async () => {
    abrirHorarios("/admin/horarios?trabajadora=3&semana=mañana");

    expect(await screen.findByRole("radio", { name: "Sindi García" })).toBeChecked();
    expect((await dias())[0]).toContain("Lunes 14 de enero");
  });

  it("los días que ya han pasado no se cambian", async () => {
    abrirHorarios();

    expect(within(await diaCon("Martes 15")).queryByRole("button")).not.toBeInTheDocument();
    expect(within(await diaCon("Miércoles 16")).getByRole("button", { name: /^Cambiar/ })).toBeInTheDocument();
  });

  it("la antigua página de turnos lleva aquí", async () => {
    const { router } = abrirHorarios("/admin/turnos");

    expect(await screen.findByRole("heading", { level: 1, name: "Horarios" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/horarios");
  });

  it("si no hay nadie activo, lo dice", async () => {
    equipo = [equipo[2]];
    abrirHorarios();

    expect(await screen.findByText("Nadie puede recibir citas")).toBeInTheDocument();
  });

  it("si no se puede cargar su horario, lo dice y deja reintentarlo", async () => {
    fallaElHorario = true;
    const { usuaria } = abrirHorarios();

    expect(await screen.findByText("No se pudo cargar su horario.")).toBeInTheDocument();
    fallaElHorario = false;
    horarios[1] = { tramos: [] };
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await horarioHabitual())[0]).toBe("LunesLibre");
  });

  it("si no se pueden cargar sus días, lo dice y deja reintentarlo", async () => {
    fallanLosDias = true;
    const { usuaria } = abrirHorarios();

    expect(await screen.findByText("No se pudieron cargar sus días.")).toBeInTheDocument();
    fallanLosDias = false;
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await dias())[3]).toMatch(/Jueves 17 de enero.*12:00–15:00.*Cambiado/);
    expect(screen.queryByText("No se pudieron cargar sus días.")).not.toBeInTheDocument();
  });

  it("si no se puede cargar el equipo, lo dice y deja reintentarlo", async () => {
    const activas = equipo;
    equipo = "error";
    const { usuaria } = abrirHorarios();

    expect(await screen.findByText("No se pudo cargar el equipo.")).toBeInTheDocument();
    equipo = activas;
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("radio", { name: "Sindi García" })).toBeChecked();
    expect(screen.queryByText("No se pudo cargar el equipo.")).not.toBeInTheDocument();
  });
});
