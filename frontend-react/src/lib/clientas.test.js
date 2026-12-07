import { describe, expect, it } from "vitest";

import { coincideConLaBusqueda } from "./clientas";

const rocio = { nombre: "Rocío", apellidos: "Sánchez Martín", telefono: "600 111 222", email: "rocio@example.com" };
const sinNada = { nombre: "Eva", apellidos: null, telefono: "611222333", email: null };

describe("coincideConLaBusqueda", () => {
  it("busca en el nombre completo sin distinguir tildes ni mayúsculas", () => {
    expect(coincideConLaBusqueda(rocio, "rocio")).toBe(true);
    expect(coincideConLaBusqueda(rocio, "SANCHEZ")).toBe(true);
    expect(coincideConLaBusqueda(rocio, "rocío sánchez")).toBe(true);
    expect(coincideConLaBusqueda(rocio, "laura")).toBe(false);
  });

  it("busca en el teléfono sin contar los espacios", () => {
    expect(coincideConLaBusqueda(rocio, "600111")).toBe(true);
    expect(coincideConLaBusqueda(sinNada, "611 222")).toBe(true);
    expect(coincideConLaBusqueda(sinNada, "699")).toBe(false);
  });

  it("busca en el email", () => {
    expect(coincideConLaBusqueda(rocio, "@example")).toBe(true);
  });

  it("una clienta sin apellidos ni email no rompe la búsqueda", () => {
    expect(coincideConLaBusqueda(sinNada, "eva")).toBe(true);
    expect(coincideConLaBusqueda(sinNada, "@")).toBe(false);
  });

  it("no cuenta los espacios de antes y después de lo buscado", () => {
    expect(coincideConLaBusqueda(rocio, "  rocío ")).toBe(true);
  });

  it("sin texto, coinciden todas", () => {
    expect(coincideConLaBusqueda(sinNada, "  ")).toBe(true);
  });
});
