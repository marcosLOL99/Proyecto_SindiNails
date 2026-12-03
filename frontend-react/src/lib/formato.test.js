import { describe, expect, it } from "vitest";

import { formatearPrecio } from "./formato";

// El espacio entre la cifra y el euro es de no separación (U+00A0): "20 €" no se parte en dos líneas.
describe("formatearPrecio", () => {
  it("un precio entero va sin decimales", () => {
    expect(formatearPrecio(20)).toBe("20 €");
  });

  it("un precio con decimales lleva dos, con coma", () => {
    expect(formatearPrecio(35.5)).toBe("35,50 €");
  });
});
