import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { addDays, format, parseISO } from "date-fns";

import { abrirPanelAdmin, filaCon, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

// "Hoy" es el miércoles 16/01/2030 a las 10:00: el mes en curso es enero de 2030.

// Lo cobrado de cada día (o mes) entre dos fechas, a cero salvo los que se digan: { "2030-01-02": [34.5, 2] }.
const ingresos = (desde, hasta, agrupar, conCobros = {}) => {
  const lista = [];
  for (let d = parseISO(desde); d <= parseISO(hasta); d = addDays(d, 1)) {
    const fecha = agrupar === "MES" ? format(d, "yyyy-MM-01") : format(d, "yyyy-MM-dd");
    if (lista.at(-1)?.fecha === fecha) continue;
    const [importe, cobros] = conCobros[fecha] ?? [0, 0];
    lista.push({ fecha, importe, cobros });
  }
  return lista;
};

const vacio = (desde, hasta, agrupar) => ({
  cobrado: 0,
  cobros: 0,
  ingresos: ingresos(desde, hasta, agrupar),
  citas: { total: 0, canceladas: 0, noVino: 0 },
  ocupacion: null,
  servicios: [],
  trabajadoras: [],
  clientas: { nuevas: 0, habituales: 0 },
});

const enero = {
  cobrado: 1234.5,
  cobros: 45,
  ingresos: ingresos("2030-01-01", "2030-01-31", "DIA", { "2030-01-02": [34.5, 2], "2030-01-14": [320, 5] }),
  citas: { total: 50, canceladas: 3, noVino: 2 },
  ocupacion: 0.7,
  servicios: [
    { id: 1, nombre: "Pedicura", citas: 12 },
    { id: 2, nombre: "Manicura", citas: 1 },
  ],
  trabajadoras: [
    { id: 1, nombre: "Sindi", apellidos: "García", color: "ROSA", citas: 20, minutosConCita: 6720, minutosDeTurno: 9600, ocupacion: 0.7, cobrado: 640 },
    { id: 2, nombre: "Ana", apellidos: "López", color: "SALVIA", citas: 3, minutosConCita: 90, minutosDeTurno: 0, ocupacion: null, cobrado: 0 },
  ],
  clientas: { nuevas: 5, habituales: 12 },
};

// Diciembre hasta el día 16 (a estas alturas): 1102,25 € (+12 %), 40 citas sin cancelar (+18 %), 5 nuevas (igual).
const diciembreHastaEl16 = {
  ...vacio("2029-12-01", "2029-12-16", "DIA"),
  cobrado: 1102.25,
  cobros: 40,
  citas: { total: 40, canceladas: 0, noVino: 0 },
  clientas: { nuevas: 5, habituales: 3 },
};

let informes; // "desde/hasta/agrupar" → informe
let pedidos;
let retenerEnero; // si es true, la primera petición de enero no responde hasta que se llame a soltarEnero
let soltarEnero;
let falla;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/informes", async ({ request }) => {
    const p = new URL(request.url).searchParams;
    const clave = `${p.get("desde")}/${p.get("hasta")}/${p.get("agrupar")}`;
    pedidos.push(clave);
    if (falla) return HttpResponse.json({ message: "Fallo" }, { status: 500 });
    if (retenerEnero && clave === "2030-01-01/2030-01-31/DIA") {
      retenerEnero = false;
      await new Promise((r) => (soltarEnero = r));
    }
    return HttpResponse.json(informes[clave] ?? vacio(p.get("desde"), p.get("hasta"), p.get("agrupar")));
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-16T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  pedidos = [];
  retenerEnero = false;
  falla = false;
  informes = {
    "2030-01-01/2030-01-31/DIA": enero,
    "2029-12-01/2029-12-16/DIA": diciembreHastaEl16,
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(() => server.close());

const abrirInformes = (ruta = "/admin/informes") => {
  const usuaria = userEvent.setup();
  const router = abrirPanelAdmin(ruta);
  return { usuaria, router };
};

const cifra = async (nombre) =>
  within(await screen.findByRole("list", { name: "Cifras del periodo" }))
    .getAllByRole("listitem")
    .find((li) => li.textContent.startsWith(nombre));

const barras = async (nombre) =>
  within(await screen.findByRole("list", { name: nombre }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

describe("Panel: informes", () => {
  it("abre el mes en curso con sus cifras y las compara con los mismos días del mes anterior", async () => {
    abrirInformes();

    expect(await screen.findByRole("heading", { level: 1, name: "Informes" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Mes" })).toBeChecked();
    expect(screen.getByText("Enero 2030")).toBeInTheDocument();
    expect(await cifra("Cobrado")).toHaveTextContent(
      /^Cobrado1\.234,50\s€45 cobros\+12\s% respecto al mes anterior a estas alturas$/,
    );
    expect(await cifra("Citas")).toHaveTextContent(/^Citas47\+18\s% respecto al mes anterior a estas alturas$/);
    expect(await cifra("Ocupación")).toHaveTextContent(/^Ocupación70\s%del equipo$/);
    expect(await cifra("Clientas nuevas")).toHaveTextContent(
      /^Clientas nuevas5y 12 habitualesIgual que el mes anterior a estas alturas$/,
    );
    expect(pedidos).toEqual(expect.arrayContaining(["2030-01-01/2030-01-31/DIA", "2029-12-01/2029-12-16/DIA"]));
  });

  it("enseña lo cobrado día a día y el mejor día", async () => {
    abrirInformes();

    const dias = await barras("Lo cobrado día a día");
    expect(dias).toHaveLength(31);
    expect(dias[1]).toMatch(/^miércoles 2 de enero: 34,50\s€ \(2 cobros\)/);
    expect(dias[2]).toMatch(/^jueves 3 de enero: 0,00\s€ \(0 cobros\)/);
    expect(screen.getByText(/El mejor día: lunes 14 de enero, con 320,00\s€/)).toBeInTheDocument();
  });

  it("los servicios más pedidos, de más a menos", async () => {
    abrirInformes();

    expect(await barras("Servicios más pedidos")).toEqual(["Pedicura12 citas", "Manicura1 cita"]);
  });

  it("por trabajadora: sus citas, su ocupación (con sus horas) y lo cobrado", async () => {
    abrirInformes();

    await screen.findByRole("table", { name: "Por trabajadora" });
    expect(filaCon("Sindi García")).toHaveTextContent(/Sindi García2070\s%112 h de 160 h640,00\s€/);
    expect(filaCon("Ana López")).toHaveTextContent(/Ana López3—sin turnos0,00\s€/);
  });

  it("las citas perdidas y las clientas que vinieron", async () => {
    abrirInformes();

    expect(await barras("Citas perdidas")).toEqual(["Canceladas3 de 50 (6 %)", "No vino2 de 50 (4 %)"]);
    expect(await barras("Clientas que vinieron")).toEqual(["Nuevas5", "Habituales12"]);
  });

  it("pasa al mes anterior, que ya ha acabado y se compara con el anterior entero", async () => {
    const { usuaria, router } = abrirInformes();
    await cifra("Cobrado");

    await usuaria.click(screen.getByRole("button", { name: "Mes anterior" }));

    expect(await screen.findByText("Diciembre 2029")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?periodo=mes&desde=2029-12-01");
    await waitFor(() =>
      expect(pedidos).toEqual(expect.arrayContaining(["2029-12-01/2029-12-31/DIA", "2029-11-01/2029-11-30/DIA"])),
    );
  });

  it("por años, lo cobrado sale mes a mes", async () => {
    informes["2030-01-01/2030-12-31/MES"] = {
      ...vacio("2030-01-01", "2030-12-31", "MES"),
      cobrado: 1234.5,
      ingresos: ingresos("2030-01-01", "2030-12-31", "MES", { "2030-01-01": [1234.5, 45] }),
    };
    const { usuaria, router } = abrirInformes();
    await cifra("Cobrado");

    await usuaria.click(screen.getByRole("radio", { name: "Año" }));

    expect(await screen.findByText("2030")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?periodo=a%C3%B1o&desde=2030-01-01");
    const meses = await barras("Lo cobrado mes a mes");
    expect(meses).toHaveLength(12);
    expect(meses[0]).toMatch(/^enero de 2030: 1\.234,50\s€ \(45 cobros\)/);
    expect(screen.getByText(/El mejor mes: enero de 2030, con 1\.234,50\s€/)).toBeInTheDocument();
    expect(pedidos).toContain("2029-01-01/2029-01-16/MES");
  });

  it("abre el periodo de la dirección", async () => {
    informes["2030-01-07/2030-01-13/DIA"] = {
      ...vacio("2030-01-07", "2030-01-13", "DIA"),
      cobrado: 20,
      cobros: 1,
      ingresos: ingresos("2030-01-07", "2030-01-13", "DIA", { "2030-01-08": [20, 1] }),
    };
    abrirInformes("/admin/informes?periodo=semana&desde=2030-01-09");

    expect(await screen.findByText("7–13 ene 2030")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Semana" })).toBeChecked();
    await waitFor(() =>
      expect(pedidos).toEqual(expect.arrayContaining(["2030-01-07/2030-01-13/DIA", "2029-12-31/2030-01-06/DIA"])),
    );
    const dias = await barras("Lo cobrado día a día");
    expect(dias).toHaveLength(7);
    expect(dias[1]).toMatch(/^martes 8 de enero: 20,00\s€ \(1 cobro\)/);
  });

  it("«Este mes» vuelve al mes en curso", async () => {
    const { usuaria } = abrirInformes("/admin/informes?periodo=mes&desde=2029-06-01");
    expect(await screen.findByText("Junio 2029")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Este mes" }));

    expect(await screen.findByText("Enero 2030")).toBeInTheDocument();
  });

  it("un periodo sin nada lo dice en cada parte", async () => {
    abrirInformes("/admin/informes?periodo=mes&desde=2029-06-01");

    expect(await cifra("Cobrado")).toHaveTextContent(/^Cobrado0,00\s€0 cobros$/);
    expect(await cifra("Ocupación")).toHaveTextContent(/^Ocupación—sin turnos$/);
    expect(screen.getByText("En este periodo no hay cobros.")).toBeInTheDocument();
    expect(screen.getByText("En este periodo no hay citas.")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Por trabajadora" })).not.toBeInTheDocument();
  });

  // Febrero se compara con enero entero: esa petición sí responde, solo se retiene la primera (la de abrir la página).
  it("si el informe de un periodo llega tarde, no pisa el del periodo que se ve", async () => {
    retenerEnero = true;
    informes["2030-02-01/2030-02-28/DIA"] = { ...vacio("2030-02-01", "2030-02-28", "DIA"), cobrado: 99, cobros: 3 };
    const { usuaria } = abrirInformes();
    await waitFor(() => expect(soltarEnero).toBeTypeOf("function"));

    await usuaria.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(await cifra("Cobrado")).toHaveTextContent(/^Cobrado99,00\s€3 cobros/);
    soltarEnero();
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.getByText("Febrero 2030")).toBeInTheDocument();
    expect(await cifra("Cobrado")).toHaveTextContent(/^Cobrado99,00\s€3 cobros/);
  });

  it("si no se puede cargar, lo dice y deja reintentarlo", async () => {
    falla = true;
    const { usuaria } = abrirInformes();

    expect(await screen.findByText("No se pudo cargar el informe.")).toBeInTheDocument();
    falla = false;
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await cifra("Cobrado")).toHaveTextContent(/1\.234,50/);
  });
});
