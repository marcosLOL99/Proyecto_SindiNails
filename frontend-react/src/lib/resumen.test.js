import { describe, expect, it } from "vitest";

import { faltasDelDia } from "./resumen";

const ana = { id: 2, nombre: "Ana", apellidos: "López" };
const periodo = (inicio, fin, motivo, trabajadorId = null) => ({
  fechaHoraInicio: inicio,
  fechaHoraFin: fin,
  motivo,
  tipo: trabajadorId ? "TRABAJADOR" : "GLOBAL",
  trabajadorId,
});

describe("faltasDelDia", () => {
  it("dice quién falta ese día (o si cierra el salón), por qué y cuándo, recortado al día", () => {
    const ausencias = [
      periodo("2030-01-15T00:00:00", "2030-01-18T00:00:00", "Vacaciones", 2), // varios días: todo el día
      periodo("2030-01-16T10:00:00", "2030-01-16T14:00:00", "Médico", 2),
      periodo("2030-01-16T15:00:00", "2030-01-17T12:00:00", "Viaje", 2), // empieza ese día y acaba al siguiente
      periodo("2030-01-15T18:00:00", "2030-01-16T12:00:00", "Curso", 2), // empezó el día anterior
      periodo("2030-01-17T00:00:00", "2030-01-18T00:00:00", "Otro día", 2),
    ];
    const cierres = [periodo("2030-01-16T00:00:00", "2030-01-17T00:00:00", "Festivo")];

    expect(faltasDelDia(ausencias, cierres, [ana], "2030-01-16")).toEqual([
      { quien: null, motivo: "Festivo", cuando: "todo el día" },
      { quien: "Ana López", motivo: "Vacaciones", cuando: "todo el día" },
      { quien: "Ana López", motivo: "Curso", cuando: "hasta las 12:00" },
      { quien: "Ana López", motivo: "Médico", cuando: "de 10:00 a 14:00" },
      { quien: "Ana López", motivo: "Viaje", cuando: "desde las 15:00" },
    ]);
  });

  it("sin nada ese día, nada", () => {
    expect(faltasDelDia([], [], [ana], "2030-01-16")).toEqual([]);
  });
});
