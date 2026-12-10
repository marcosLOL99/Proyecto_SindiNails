import { describe, expect, it } from "vitest";

import {
  comparacionDe,
  etiquetaDelTramo,
  formatearHoras,
  moverPeriodo,
  periodoDeLaDireccion,
  textoDeVariacion,
  tituloDelPeriodo,
  variacion,
} from "./informes";

const HOY = new Date("2026-12-10T12:00:00");
const direccion = (texto) => new URLSearchParams(texto);

describe("periodoDeLaDireccion", () => {
  it("sin nada, es el mes de hoy, día a día", () => {
    expect(periodoDeLaDireccion(direccion(""), HOY)).toEqual({
      tipo: "mes",
      desde: "2026-12-01",
      hasta: "2026-12-31",
      agrupar: "DIA",
    });
  });

  it("lleva cualquier día al comienzo de su semana (de lunes a domingo), su mes o su año", () => {
    expect(periodoDeLaDireccion(direccion("periodo=semana&desde=2026-12-10"), HOY)).toEqual({
      tipo: "semana",
      desde: "2026-12-07",
      hasta: "2026-12-13",
      agrupar: "DIA",
    });
    expect(periodoDeLaDireccion(direccion("periodo=mes&desde=2028-02-15"), HOY)).toMatchObject({
      desde: "2028-02-01",
      hasta: "2028-02-29",
    });
    expect(periodoDeLaDireccion(direccion("periodo=año&desde=2025-06-15"), HOY)).toEqual({
      tipo: "año",
      desde: "2025-01-01",
      hasta: "2025-12-31",
      agrupar: "MES",
    });
  });

  it("con un periodo o una fecha que no valen, el mes de hoy", () => {
    expect(periodoDeLaDireccion(direccion("periodo=siglo&desde=2026-02-31"), HOY)).toMatchObject({
      tipo: "mes",
      desde: "2026-12-01",
    });
  });
});

describe("moverPeriodo", () => {
  it("pasa a la semana, el mes o el año de al lado", () => {
    const semana = periodoDeLaDireccion(direccion("periodo=semana&desde=2026-12-28"), HOY);
    expect(moverPeriodo(semana, 1)).toMatchObject({ desde: "2027-01-04", hasta: "2027-01-10" });
    const mes = periodoDeLaDireccion(direccion("periodo=mes&desde=2026-03-01"), HOY);
    expect(moverPeriodo(mes, -1)).toMatchObject({ desde: "2026-02-01", hasta: "2026-02-28" });
    const año = periodoDeLaDireccion(direccion("periodo=año&desde=2026-01-01"), HOY);
    expect(moverPeriodo(año, 1)).toMatchObject({ desde: "2027-01-01", hasta: "2027-12-31", agrupar: "MES" });
  });
});

describe("tituloDelPeriodo", () => {
  it("dice la semana, el mes o el año", () => {
    const de = (texto) => tituloDelPeriodo(periodoDeLaDireccion(direccion(texto), HOY));
    expect(de("periodo=semana&desde=2026-12-07")).toBe("7–13 dic 2026");
    expect(de("periodo=semana&desde=2026-12-28")).toBe("28 dic 2026 – 3 ene 2027");
    expect(de("periodo=semana&desde=2027-03-29")).toBe("29 mar – 4 abr 2027");
    expect(de("periodo=mes&desde=2026-12-01")).toBe("Diciembre 2026");
    expect(de("periodo=año&desde=2026-01-01")).toBe("2026");
  });
});

describe("comparacionDe", () => {
  it("un periodo ya acabado se compara con el anterior entero", () => {
    const noviembre = periodoDeLaDireccion(direccion("periodo=mes&desde=2026-11-01"), HOY);
    expect(comparacionDe(noviembre, HOY)).toEqual({
      desde: "2026-10-01",
      hasta: "2026-10-31",
      agrupar: "DIA",
      aEstasAlturas: false,
    });
  });

  it("el periodo en curso se compara con los mismos días del anterior, hasta hoy", () => {
    const diciembre = periodoDeLaDireccion(direccion(""), HOY);
    expect(comparacionDe(diciembre, HOY)).toEqual({
      desde: "2026-11-01",
      hasta: "2026-11-10",
      agrupar: "DIA",
      aEstasAlturas: true,
    });
    const esteAño = periodoDeLaDireccion(direccion("periodo=año"), HOY);
    expect(comparacionDe(esteAño, HOY)).toMatchObject({ desde: "2025-01-01", hasta: "2025-12-10", aEstasAlturas: true });
  });
});

describe("variacion y su texto", () => {
  it("es el cambio en tanto por ciento, redondeado; sin nada antes, no hay comparación", () => {
    expect(variacion(112, 100)).toBe(12);
    expect(variacion(95, 100)).toBe(-5);
    expect(variacion(1, 3)).toBe(-67);
    expect(variacion(10, 0)).toBeNull();
  });

  it("lo dice respecto al periodo anterior, y a estas alturas si el periodo está en curso", () => {
    expect(textoDeVariacion(12, "mes", false)).toBe("+12 % respecto al mes anterior");
    expect(textoDeVariacion(-5, "semana", true)).toBe("−5 % respecto a la semana anterior a estas alturas");
    expect(textoDeVariacion(0, "año", false)).toBe("Igual que el año anterior");
    expect(textoDeVariacion(3, "semana", false)).toBe("+3\u00a0% respecto a la semana anterior");
    expect(textoDeVariacion(3, "año", false)).toBe("+3\u00a0% respecto al año anterior");
    expect(textoDeVariacion(0, "semana", false)).toBe("Igual que la semana anterior");
    expect(textoDeVariacion(0, "mes", true)).toBe("Igual que el mes anterior a estas alturas");
    expect(textoDeVariacion(null, "mes", false)).toBeNull();
  });
});

describe("etiquetaDelTramo", () => {
  it("corta para el eje y larga para el lector de pantalla", () => {
    expect(etiquetaDelTramo("2026-12-14", "semana")).toEqual({ corta: "lun 14", larga: "lunes 14 de diciembre" });
    expect(etiquetaDelTramo("2026-12-14", "mes")).toEqual({ corta: "14", larga: "lunes 14 de diciembre" });
    expect(etiquetaDelTramo("2026-03-01", "año")).toEqual({ corta: "mar", larga: "marzo de 2026" });
  });
});

describe("formatearHoras", () => {
  it("dice las horas y los minutos que sobran", () => {
    expect(formatearHoras(6720)).toBe("112 h");
    expect(formatearHoras(90)).toBe("1 h 30 min");
    expect(formatearHoras(45)).toBe("45 min");
    expect(formatearHoras(0)).toBe("0 h");
  });
});
