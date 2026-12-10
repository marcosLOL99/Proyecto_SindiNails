import { describe, expect, it } from "vitest";

import { formatearImporte, formatearPorcentaje, formatearPrecio } from "./formato";

// El espacio entre la cifra y el euro es de no separación (U+00A0): "20 €" no se parte en dos líneas.
describe("formatearPrecio", () => {
  it("un precio entero va sin decimales", () => {
    expect(formatearPrecio(20)).toBe("20 €");
  });

  it("un precio con decimales lleva dos, con coma", () => {
    expect(formatearPrecio(35.5)).toBe("35,50 €");
  });
});

// Lo cobrado, siempre con dos decimales (como en un ticket), y con punto de miles.
describe("formatearImporte", () => {
  it("lleva siempre dos decimales", () => {
    expect(formatearImporte(20)).toBe("20,00 €");
    expect(formatearImporte(17.5)).toBe("17,50 €");
    expect(formatearImporte(0)).toBe("0,00 €");
  });

  it("separa los miles", () => {
    expect(formatearImporte(1234.5)).toBe("1.234,50 €");
  });
});

// Una proporción (de 0 a 1) en tanto por ciento, sin decimales: "70 %".
describe("formatearPorcentaje", () => {
  it("redondea al entero y separa el signo con un espacio de no separación", () => {
    expect(formatearPorcentaje(0.7)).toBe("70 %");
    expect(formatearPorcentaje(0.666)).toBe("67 %");
    expect(formatearPorcentaje(0)).toBe("0 %");
  });
});
