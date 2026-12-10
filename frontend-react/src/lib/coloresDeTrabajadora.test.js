import { describe, expect, it } from "vitest";

import { colorDe } from "./coloresDeTrabajadora";

describe("colorDe", () => {
  it("da el color de la trabajadora", () => {
    expect(colorDe({ color: "AGUA" })).toMatchObject({ clave: "AGUA", fondo: "bg-trabajadora-agua" });
    expect(colorDe({ color: "CIRUELA" }).borde).toBe("border-l-trabajadora-ciruela");
  });

  it("sin color, o con uno que no conoce, da el primero", () => {
    expect(colorDe(null).clave).toBe("ROSA");
    expect(colorDe({}).clave).toBe("ROSA");
    expect(colorDe({ color: "AZUL" }).clave).toBe("ROSA");
  });
});
