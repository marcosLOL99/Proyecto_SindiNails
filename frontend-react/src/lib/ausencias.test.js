import { describe, expect, it } from "vitest";

import { describirPeriodo } from "./ausencias";

const hoy = new Date("2030-01-14T10:00:00");

describe("describirPeriodo", () => {
  it("un día entero", () => {
    expect(describirPeriodo("2030-12-25T00:00:00", "2030-12-26T00:00:00", hoy)).toBe("25 dic, todo el día");
  });

  it("varios días enteros, del mismo mes o de dos", () => {
    expect(describirPeriodo("2030-02-03T00:00:00", "2030-02-08T00:00:00", hoy)).toBe("Del 3 al 7 feb");
    expect(describirPeriodo("2030-01-30T00:00:00", "2030-02-03T00:00:00", hoy)).toBe("Del 30 ene al 2 feb");
  });

  it("unas horas de un día, o de varios", () => {
    expect(describirPeriodo("2030-02-03T10:00:00", "2030-02-03T14:00:00", hoy)).toBe("3 feb, de 10:00 a 14:00");
    // Solo una de las dos horas a las 00:00: no son días enteros.
    expect(describirPeriodo("2030-02-03T00:00:00", "2030-02-03T14:00:00", hoy)).toBe("3 feb, de 00:00 a 14:00");
    expect(describirPeriodo("2030-02-03T10:00:00", "2030-02-04T00:00:00", hoy)).toBe(
      "Del 3 feb a las 10:00 al 4 feb a las 00:00",
    );
    expect(describirPeriodo("2030-02-03T10:00:00", "2030-02-05T14:00:00", hoy)).toBe(
      "Del 3 feb a las 10:00 al 5 feb a las 14:00",
    );
  });

  it("el año sale solo si no es el de hoy", () => {
    expect(describirPeriodo("2030-12-30T00:00:00", "2031-01-03T00:00:00", hoy)).toBe("Del 30 dic al 2 ene 2031");
    expect(describirPeriodo("2029-12-25T00:00:00", "2029-12-26T00:00:00", hoy)).toBe("25 dic 2029, todo el día");
  });
});
