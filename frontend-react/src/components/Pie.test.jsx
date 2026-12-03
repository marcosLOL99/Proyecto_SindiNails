import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { administradora, iniciarSesionComo, renderizarApp } from "../test/autenticacion.jsx";

const server = setupServer(http.get("*/api/users/me", () => HttpResponse.json(administradora)));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("Pie de página", () => {
  it("da la dirección, el horario y las formas de contacto del salón", async () => {
    renderizarApp("/");

    const pie = await screen.findByRole("contentinfo");
    expect(within(pie).getByText("Av. Elduayen, 16, 36380 Gondomar, Pontevedra")).toBeInTheDocument();
    expect(within(pie).getByRole("link", { name: "674 13 22 33" })).toHaveAttribute("href", "tel:+34674132233");
    expect(within(pie).getByRole("link", { name: "Sindinails2022@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:Sindinails2022@gmail.com",
    );
    expect(within(pie).getByText("Lunes a jueves")).toBeInTheDocument();
    expect(within(pie).getByText("9:00–14:00 y 15:00–18:00")).toBeInTheDocument();
    expect(within(pie).getByText("Sábados")).toBeInTheDocument();
  });

  it("no aparece en el panel de administración", async () => {
    iniciarSesionComo("ADMIN");
    renderizarApp("/admin");

    expect(await screen.findByRole("heading", { name: "Panel de administración" })).toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  it("sí aparece en una dirección que solo empieza como el panel", async () => {
    renderizarApp("/administracion");

    expect(await screen.findByRole("heading", { name: "Página no encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });
});
