import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

const manicura = { id: 1, nombre: "Manicura" };
const pedicura = { id: 2, nombre: "Pedicura" };
const cejas = { id: 3, nombre: "Cejas" }; // sin servicios
const servicio = (id, nombre, tipoServicio, oculto = false) => ({
  id,
  nombre,
  descripcion: "",
  precio: 20,
  duracionEnMinutos: 30,
  tipoServicio,
  oculto,
});
const servicios = [
  servicio(10, "Semipermanente", manicura),
  servicio(11, "Nivelación", manicura),
  servicio(12, "Retirar gel", manicura, true),
  servicio(20, "Pedicura completa", pedicura),
];

let equipo;
let enviadas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/trabajadores", () =>
    equipo === "error" ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(equipo),
  ),
  http.get("*/api/tiposervicios", () => HttpResponse.json([manicura, pedicura, cejas])),
  http.get("*/api/admin/servicios", () => HttpResponse.json(servicios)),
  http.post("*/api/admin/trabajadores", async ({ request }) => {
    const datos = await request.json();
    enviadas.push(["POST", datos]);
    const nueva = { id: 9, ...datos };
    equipo = [...equipo, nueva];
    return HttpResponse.json(nueva, { status: 201 });
  }),
  http.put("*/api/admin/trabajadores/:id", async ({ request, params }) => {
    const datos = await request.json();
    enviadas.push([`PUT ${params.id}`, datos]);
    equipo = equipo.map((t) => (t.id === Number(params.id) ? { id: t.id, ...datos } : t));
    return HttpResponse.json({ id: Number(params.id), ...datos });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  enviadas = [];
  equipo = [
    { id: 1, nombre: "Sindi", apellidos: "García", activo: true, color: "ROSA", servicios: [10, 11, 12, 20] },
    { id: 2, nombre: "Ana", apellidos: "López", activo: true, color: "SALVIA", servicios: [10, 11] },
    { id: 3, nombre: "Lucía", apellidos: "Martín", activo: false, color: "LAVANDA", servicios: [] },
  ];
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const abrirEquipo = () => {
  const usuaria = userEvent.setup();
  abrirPanelAdmin("/admin/equipo");
  return usuaria;
};

const filas = async () => within(await screen.findByRole("list", { name: "Equipo" })).getAllByRole("listitem");

const editar = async (usuaria, nombre) => {
  await usuaria.click(await screen.findByRole("button", { name: new RegExp(`^${nombre}`) }));
  return screen.findByRole("dialog", { name: `Editar «${nombre}»` });
};

describe("Equipo", () => {
  it("enseña a cada trabajadora con su estado y cuántos servicios hace", async () => {
    abrirEquipo();

    expect((await filas()).map((f) => f.textContent)).toEqual([
      "Sindi GarcíaHace los 4 servicios",
      "Ana LópezHace 2 de 4",
      "Lucía MartínInactivaNo hace ningún servicio",
    ]);
  });

  it("si no se puede cargar, lo dice y deja reintentarlo", async () => {
    equipo = "error";
    const usuaria = abrirEquipo();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar el equipo.");
    equipo = [];
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Aún no hay nadie en el equipo")).toBeInTheDocument();
  });

  it("la dirección antigua lleva a Equipo", async () => {
    abrirPanelAdmin("/admin/trabajadores");

    expect(await screen.findByRole("heading", { level: 1, name: "Equipo" })).toBeInTheDocument();
  });
});

describe("Editar una trabajadora", () => {
  it("enseña sus datos, su color y los servicios que hace, por categoría (los ocultos, marcados)", async () => {
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");

    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Ana");
    expect(within(dialogo).getByLabelText("Apellidos")).toHaveValue("López");
    expect(within(dialogo).getByRole("radio", { name: "Salvia" })).toBeChecked();
    expect(within(dialogo).getByRole("switch", { name: "Puede recibir citas" })).toBeChecked();
    const deManicura = within(dialogo).getByRole("group", { name: "Manicura" });
    expect(within(deManicura).getByRole("checkbox", { name: "Semipermanente" })).toBeChecked();
    expect(within(deManicura).getByRole("checkbox", { name: "Retirar gel (oculto)" })).not.toBeChecked();
    const dePedicura = within(dialogo).getByRole("group", { name: "Pedicura" });
    expect(within(dePedicura).getByRole("checkbox", { name: "Pedicura completa" })).not.toBeChecked();
    // Una categoría sin servicios no sale.
    expect(within(dialogo).queryByRole("group", { name: "Cejas" })).not.toBeInTheDocument();
  });

  it("dice qué colores tienen ya otras trabajadoras (se pueden repetir)", async () => {
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");

    expect(within(dialogo).getByRole("radio", { name: "Rosa, lo tiene Sindi" })).toBeEnabled();
    expect(within(dialogo).getByRole("radio", { name: "Coral" })).toBeEnabled();
  });

  it("guarda sus servicios, su color y si puede recibir citas", async () => {
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");
    await usuaria.click(within(dialogo).getByRole("checkbox", { name: "Pedicura completa" }));
    await usuaria.click(within(dialogo).getByRole("checkbox", { name: "Nivelación" }));
    await usuaria.click(within(dialogo).getByRole("radio", { name: "Agua" }));
    await usuaria.click(within(dialogo).getByRole("switch", { name: "Puede recibir citas" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Cambios guardados.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      ["PUT 2", { nombre: "Ana", apellidos: "López", activo: false, color: "AGUA", servicios: [10, 20] }],
    ]);
    await waitFor(async () =>
      expect((await filas()).map((f) => f.textContent)).toContain("Ana LópezInactivaHace 2 de 4"),
    );
  });

  it("«Todos» y «Ninguno» marcan o desmarcan los servicios de una categoría", async () => {
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Todos los de Pedicura" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Ninguno de Manicura" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(enviadas[0][1].servicios).toEqual([20]));
  });

  it("no guarda sin nombre ni apellidos, y lo dice junto a cada campo", async () => {
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");
    await usuaria.clear(within(dialogo).getByLabelText("Nombre"));
    await usuaria.clear(within(dialogo).getByLabelText("Apellidos"));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialogo).findByText("Escribe el nombre.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Escribe los apellidos.")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Nombre")).toHaveFocus();
    expect(enviadas).toEqual([]);
  });

  it("si no se puede guardar, lo dice en el diálogo y no lo cierra", async () => {
    server.use(
      http.put("*/api/admin/trabajadores/:id", () =>
        HttpResponse.json({ message: "Servicio no encontrado con id: 20" }, { status: 404 }),
      ),
    );
    const usuaria = abrirEquipo();

    const dialogo = await editar(usuaria, "Ana López");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Servicio no encontrado con id: 20");
    expect(screen.getByRole("dialog", { name: "Editar «Ana López»" })).toBeInTheDocument();
  });
});

describe("Nueva trabajadora", () => {
  it("empieza haciendo todos los servicios, activa y con un color que no tiene nadie", async () => {
    const usuaria = abrirEquipo();
    await filas();

    await usuaria.click(screen.getByRole("button", { name: "Nueva trabajadora" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva trabajadora" });
    expect(within(dialogo).getByRole("radio", { name: "Coral" })).toBeChecked();
    expect(within(dialogo).getByRole("switch", { name: "Puede recibir citas" })).toBeChecked();
    expect(within(dialogo).getAllByRole("checkbox").every((c) => c.getAttribute("aria-checked") === "true")).toBe(true);
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Laura");
    await usuaria.type(within(dialogo).getByLabelText("Apellidos"), "Ruiz");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear trabajadora" }));

    expect(await screen.findByText("Trabajadora creada.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      ["POST", { nombre: "Laura", apellidos: "Ruiz", activo: true, color: "CORAL", servicios: [10, 11, 12, 20] }],
    ]);
    await waitFor(async () => expect(await filas()).toHaveLength(4));
  });
});
