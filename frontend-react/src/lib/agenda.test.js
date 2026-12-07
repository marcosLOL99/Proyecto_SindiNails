import { describe, expect, it } from "vitest";

import { aHora, bloquesDelDia, esDia, franjaDelDia, tramosLibres } from "./agenda";

const LUNES = "2030-01-14";
const turno = (trabajadorId, fecha, horaInicio, horaFin) => ({ trabajadorId, fecha, horaInicio, horaFin });
const periodo = (fechaHoraInicio, fechaHoraFin, extra = {}) => ({ fechaHoraInicio, fechaHoraFin, motivo: "Médico", ...extra });
const cita = (trabajadorId, fechaHoraInicio, fechaHoraFin) => ({ trabajador: { id: trabajadorId }, fechaHoraInicio, fechaHoraFin });
const vacia = { turnos: [], ausencias: [], cierres: [], citas: [] };
// Antes del día pedido: no recorta nada.
const ANTES = new Date("2030-01-13T12:00:00");

const enHoras = (tramos) => tramos.map((t) => `${aHora(t.inicio)}-${aHora(t.fin)}`);

describe("tramosLibres", () => {
  it("son los turnos de la trabajadora ese día, sin lo ocupado por sus citas, sus ausencias y los cierres", () => {
    const agenda = {
      turnos: [
        turno(1, LUNES, "10:00:00", "14:00:00"),
        turno(1, LUNES, "16:00:00", "20:00:00"),
        turno(2, LUNES, "10:00:00", "14:00:00"),
        turno(1, "2030-01-15", "10:00:00", "14:00:00"),
      ],
      ausencias: [periodo(`${LUNES}T12:00:00`, `${LUNES}T13:00:00`, { trabajadorId: 1 }),
        periodo(`${LUNES}T10:00:00`, `${LUNES}T14:00:00`, { trabajadorId: 2 })],
      cierres: [periodo(`${LUNES}T19:00:00`, "2030-01-16T00:00:00")],
      citas: [cita(1, `${LUNES}T10:00:00`, `${LUNES}T10:45:00`), cita(2, `${LUNES}T16:00:00`, `${LUNES}T17:00:00`)],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual(["10:45-12:00", "13:00-14:00", "16:00-19:00"]);
  });

  it("una cita en la que la clienta no vino deja libre su hueco", () => {
    const agenda = {
      ...vacia,
      turnos: [turno(1, LUNES, "10:00:00", "12:00:00")],
      citas: [
        { ...cita(1, `${LUNES}T10:00:00`, `${LUNES}T11:00:00`), estado: "NO_PRESENTADA" },
        { ...cita(1, `${LUNES}T11:00:00`, `${LUNES}T11:30:00`), estado: "CONFIRMADA" },
      ],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual(["10:00-11:00", "11:30-12:00"]);
  });

  it("no ofrece huecos de menos de 15 minutos", () => {
    const agenda = {
      ...vacia,
      turnos: [turno(1, LUNES, "10:00:00", "11:00:00")],
      citas: [cita(1, `${LUNES}T10:10:00`, `${LUNES}T10:50:00`)],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual([]);
  });

  it("hoy empiezan en el siguiente cuarto de hora", () => {
    const agenda = { ...vacia, turnos: [turno(1, LUNES, "10:00:00", "14:00:00")] };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, new Date(`${LUNES}T11:05:00`)))).toEqual(["11:15-14:00"]);
    expect(enHoras(tramosLibres(agenda, 1, LUNES, new Date(`${LUNES}T11:15:00`)))).toEqual(["11:15-14:00"]);
  });

  it("un hueco de justo 15 minutos sí se ofrece", () => {
    const agenda = {
      ...vacia,
      turnos: [turno(1, LUNES, "10:00:00", "11:00:00")],
      citas: [cita(1, `${LUNES}T10:15:00`, `${LUNES}T11:00:00`)],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual(["10:00-10:15"]);
  });

  it("salen por hora aunque los turnos lleguen desordenados", () => {
    const agenda = {
      ...vacia,
      turnos: [turno(1, LUNES, "16:00:00", "20:00:00"), turno(1, LUNES, "10:00:00", "14:00:00")],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual(["10:00-14:00", "16:00-20:00"]);
  });

  it("que otra trabajadora esté inactiva no le quita los huecos", () => {
    const agenda = {
      ...vacia,
      trabajadoras: [{ id: 2, activo: false }, { id: 1, activo: true }],
      turnos: [turno(1, LUNES, "10:00:00", "14:00:00")],
    };

    expect(enHoras(tramosLibres(agenda, 1, LUNES, ANTES))).toEqual(["10:00-14:00"]);
  });

  it("una trabajadora inactiva no tiene huecos (no se le puede dar cita)", () => {
    const agenda = {
      ...vacia,
      trabajadoras: [{ id: 1, activo: false }],
      turnos: [turno(1, LUNES, "10:00:00", "14:00:00")],
    };

    expect(tramosLibres(agenda, 1, LUNES, ANTES)).toEqual([]);
  });

  // El domingo 29 de marzo de 2026 dura 23 horas en Madrid (a las 2:00 son las 3:00): las citas se colocan por la
  // hora del reloj, como los turnos, y no por el tiempo transcurrido desde las 00:00.
  it("el día del cambio de hora, las citas restan su hora del reloj", () => {
    const domingo = "2026-03-29";
    const agenda = {
      ...vacia,
      turnos: [turno(1, domingo, "10:00:00", "14:00:00")],
      citas: [cita(1, `${domingo}T11:00:00`, `${domingo}T12:00:00`)],
    };

    expect(enHoras(tramosLibres(agenda, 1, domingo, new Date("2026-03-28T12:00:00")))).toEqual(["10:00-11:00", "12:00-14:00"]);
  });

  it("un día que ya ha pasado no tiene huecos", () => {
    const agenda = { ...vacia, turnos: [turno(1, LUNES, "10:00:00", "14:00:00")] };

    expect(tramosLibres(agenda, 1, LUNES, new Date("2030-01-15T08:00:00"))).toEqual([]);
  });
});

describe("bloquesDelDia", () => {
  it("el día del cambio de hora de otoño (25 horas), una ausencia de 10:00 a 12:00 va de 10:00 a 12:00", () => {
    const [bloque] = bloquesDelDia([periodo("2026-10-25T10:00:00", "2026-10-25T12:00:00")], "2026-10-25");

    expect([aHora(bloque.inicio), aHora(bloque.fin)]).toEqual(["10:00", "12:00"]);
  });

  it("un periodo que acaba justo a las 00:00 del día no lo toca", () => {
    expect(bloquesDelDia([periodo("2030-01-13T20:00:00", `${LUNES}T00:00:00`)], LUNES)).toEqual([]);
  });

  it("recorta al día los periodos que empiezan antes o acaban después", () => {
    const bloques = bloquesDelDia([periodo("2030-01-13T18:00:00", `${LUNES}T11:00:00`),
      periodo(`${LUNES}T19:00:00`, "2030-01-16T00:00:00"), periodo("2030-01-15T10:00:00", "2030-01-15T11:00:00")], LUNES);

    expect(bloques.map((b) => `${aHora(b.inicio)}-${aHora(b.fin)}`)).toEqual(["00:00-11:00", "19:00-24:00"]);
  });
});

describe("esDia", () => {
  it("solo acepta días que existen, escritos yyyy-MM-dd", () => {
    expect(esDia("2030-01-14")).toBe(true);
    expect(esDia("2028-02-29")).toBe(true);
    expect(esDia("2030-02-31")).toBe(false);
    expect(esDia("2030-13-01")).toBe(false);
    expect(esDia("14-01-2030")).toBe(false);
    expect(esDia("")).toBe(false);
    expect(esDia(null)).toBe(false);
  });
});

describe("franjaDelDia", () => {
  it("va de la hora en punto del primer turno a la del final del último", () => {
    const turnos = [turno(1, LUNES, "10:30:00", "14:00:00"), turno(2, LUNES, "16:00:00", "20:15:00")];

    expect(franjaDelDia(turnos, [])).toEqual({ inicio: 10 * 60, fin: 21 * 60 });
  });

  it("se alarga para que quepan las citas fuera de turno", () => {
    const turnos = [turno(1, LUNES, "10:00:00", "14:00:00")];

    expect(franjaDelDia(turnos, [cita(1, `${LUNES}T08:30:00`, `${LUNES}T09:15:00`)], LUNES)).toEqual({
      inicio: 8 * 60,
      fin: 14 * 60,
    });
  });

  it("sin turnos ni citas, de 9:00 a 21:00", () => {
    expect(franjaDelDia([], [], LUNES)).toEqual({ inicio: 9 * 60, fin: 21 * 60 });
  });
});
