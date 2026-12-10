import { describe, expect, it } from "vitest";

import { aHorarioDeLaApi, describirTramos, esquemaDeTramos, tramoSiguiente } from "./horarios";

const errores = (tramos) =>
  (esquemaDeTramos.safeParse(tramos).error?.issues ?? []).map((i) => `${i.path.join(".")}: ${i.message}`);

describe("horarios", () => {
  it("describe los tramos de un día", () => {
    expect(describirTramos([])).toBe("Libre");
    expect(
      describirTramos([
        { horaInicio: "10:00:00", horaFin: "14:00:00" },
        { horaInicio: "16:00:00", horaFin: "20:00:00" },
      ]),
    ).toBe("10:00–14:00 · 16:00–20:00");
  });

  it("pasa el formulario de la semana a la API, con su día", () => {
    const dias = Array.from({ length: 7 }, () => ({ tramos: [] }));
    dias[0].tramos = [{ inicio: "10:00", fin: "14:00" }];
    dias[5].tramos = [{ inicio: "09:00", fin: "13:00" }];

    expect(aHorarioDeLaApi({ dias })).toEqual({
      tramos: [
        { dia: "MONDAY", horaInicio: "10:00", horaFin: "14:00" },
        { dia: "SATURDAY", horaInicio: "09:00", horaFin: "13:00" },
      ],
    });
  });

  it("un tramo nuevo empieza donde acaba el anterior y dura 4 horas, sin pasar de las 23:59", () => {
    expect(tramoSiguiente([])).toEqual({ inicio: "10:00", fin: "14:00" });
    expect(tramoSiguiente([{ inicio: "10:00", fin: "14:30" }])).toEqual({ inicio: "14:30", fin: "18:30" });
    expect(tramoSiguiente([{ inicio: "01:00", fin: "05:05" }])).toEqual({ inicio: "05:05", fin: "09:05" });
    expect(tramoSiguiente([{ inicio: "15:00", fin: "19:00" }])).toEqual({ inicio: "19:00", fin: "23:00" });
    expect(tramoSiguiente([{ inicio: "16:00", fin: "21:00" }])).toEqual({ inicio: "21:00", fin: "23:59" });
    // Si el anterior acaba a las 23:59 ya no cabe nada después: empieza a las 10:00, como el primero.
    expect(tramoSiguiente([{ inicio: "16:00", fin: "23:59" }])).toEqual({ inicio: "10:00", fin: "14:00" });
  });

  it("valida los tramos: sus dos horas, que acaben después de empezar y que no se pisen", () => {
    expect(errores([{ inicio: "10:00", fin: "14:00" }, { inicio: "14:00", fin: "18:00" }])).toEqual([]);
    expect(errores([{ inicio: "", fin: "" }])).toEqual(["0.inicio: Pon la hora de inicio.", "0.fin: Pon la hora de fin."]);
    expect(errores([{ inicio: "14:00", fin: "10:00" }])).toEqual(["0.fin: Tiene que acabar después de empezar."]);
    expect(errores([{ inicio: "10:00", fin: "10:00" }])).toEqual(["0.fin: Tiene que acabar después de empezar."]);
    expect(errores([{ inicio: "14:00", fin: "" }])).toEqual(["0.fin: Pon la hora de fin."]);
    expect(errores([{ inicio: "13:00", fin: "18:00" }, { inicio: "10:00", fin: "14:00" }])).toEqual([
      "0.inicio: Se solapa con otro tramo del día.",
    ]);
  });

  it("un tramo incompleto o al revés solo da su propio error, no el de solaparse", () => {
    expect(errores([{ inicio: "10:00", fin: "14:00" }, { inicio: "13:00", fin: "12:00" }])).toEqual([
      "1.fin: Tiene que acabar después de empezar.",
    ]);
    expect(errores([{ inicio: "10:00", fin: "14:00" }, { inicio: "12:00", fin: "12:00" }])).toEqual([
      "1.fin: Tiene que acabar después de empezar.",
    ]);
    expect(errores([{ inicio: "10:00", fin: "14:00" }, { inicio: "12:00", fin: "" }])).toEqual([
      "1.fin: Pon la hora de fin.",
    ]);
    expect(errores([{ inicio: "10:00", fin: "14:00" }, { inicio: "", fin: "12:00" }])).toEqual([
      "1.inicio: Pon la hora de inicio.",
    ]);
  });
});
