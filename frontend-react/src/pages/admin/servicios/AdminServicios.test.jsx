import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { abrirPanelAdmin, elegirOpcion, sesionDeAdministradora } from "../../../test/panelAdmin.jsx";

const manicura = { id: 1, nombre: "Manicura" };
const pedicura = { id: 2, nombre: "Pedicura" };
const cejas = { id: 3, nombre: "Cejas" };

const servicio = (id, nombre, tipo, precio, duracionEnMinutos, oculto = false) => ({
  id,
  nombre,
  descripcion: `${nombre}, descripción`,
  precio,
  duracionEnMinutos,
  tipoServicio: tipo,
  oculto,
});

let catalogo;
let enviadas;
let pedidas;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/tiposervicios", () => {
    pedidas += 1;
    return catalogo === "error"
      ? HttpResponse.json({ message: "Fallo" }, { status: 500 })
      : HttpResponse.json(catalogo.categorias);
  }),
  http.get("*/api/admin/servicios", () =>
    catalogo === "error" ? HttpResponse.json({ message: "Fallo" }, { status: 500 }) : HttpResponse.json(catalogo.servicios),
  ),
  http.post("*/api/admin/tiposervicios", async ({ request }) => {
    const datos = await request.json();
    enviadas.push(["POST tiposervicios", datos]);
    const nueva = { id: 9, ...datos };
    catalogo.categorias.push(nueva);
    return HttpResponse.json(nueva, { status: 201 });
  }),
  http.put("*/api/admin/tiposervicios/orden", async ({ request }) => {
    const ids = await request.json();
    enviadas.push(["PUT tiposervicios/orden", ids]);
    catalogo.categorias = ids.map((id) => catalogo.categorias.find((c) => c.id === id));
    return HttpResponse.json(catalogo.categorias);
  }),
  http.put("*/api/admin/tiposervicios/:id/servicios/orden", async ({ request, params }) => {
    const ids = await request.json();
    enviadas.push([`PUT tiposervicios/${params.id}/servicios/orden`, ids]);
    const otros = catalogo.servicios.filter((s) => s.tipoServicio.id !== Number(params.id));
    catalogo.servicios = [...otros, ...ids.map((id) => catalogo.servicios.find((s) => s.id === id))];
    return HttpResponse.json([]);
  }),
  http.put("*/api/admin/tiposervicios/:id", async ({ request, params }) => {
    const datos = await request.json();
    enviadas.push([`PUT tiposervicios/${params.id}`, datos]);
    catalogo.categorias = catalogo.categorias.map((c) => (c.id === Number(params.id) ? { ...c, ...datos } : c));
    return HttpResponse.json({ id: Number(params.id), ...datos });
  }),
  http.delete("*/api/admin/tiposervicios/:id", ({ params }) => {
    enviadas.push([`DELETE tiposervicios/${params.id}`]);
    catalogo.categorias = catalogo.categorias.filter((c) => c.id !== Number(params.id));
    return new HttpResponse(null, { status: 204 });
  }),
  http.post("*/api/admin/servicios", async ({ request }) => {
    const datos = await request.json();
    enviadas.push(["POST servicios", datos]);
    return HttpResponse.json({ id: 50, ...datos }, { status: 201 });
  }),
  http.put("*/api/admin/servicios/:id", async ({ request, params }) => {
    const datos = await request.json();
    enviadas.push([`PUT servicios/${params.id}`, datos]);
    return HttpResponse.json({ id: Number(params.id), ...datos });
  }),
  http.delete("*/api/admin/servicios/:id", ({ params }) => {
    enviadas.push([`DELETE servicios/${params.id}`]);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  enviadas = [];
  pedidas = 0;
  catalogo = {
    categorias: [manicura, pedicura, cejas],
    servicios: [
      servicio(10, "Semipermanente", manicura, 20, 45),
      servicio(11, "Nivelación", manicura, 25.5, 60),
      servicio(12, "Retirar gel", manicura, 5, 15, true),
      servicio(20, "Pedicura completa", pedicura, 30, 60),
    ],
  };
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const abrirServicios = () => {
  const usuaria = userEvent.setup();
  const router = abrirPanelAdmin("/admin/servicios");
  return { usuaria, router };
};

const categoria = (nombre) => screen.findByRole("region", { name: nombre });
const nombresDeCategorias = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("Catálogo del panel", () => {
  it("enseña cada categoría en su orden, con sus servicios, su duración y su precio; los ocultos, marcados", async () => {
    abrirServicios();

    const manos = await categoria("Manicura");

    expect(nombresDeCategorias()).toEqual(["Manicura", "Pedicura", "Cejas"]);
    const servicios = within(within(manos).getByRole("list", { name: "Servicios de Manicura" })).getAllByRole("listitem");
    expect(servicios.map((s) => s.textContent)).toEqual([
      "Semipermanente45 min20 €",
      "Nivelación60 min25,50 €",
      "Retirar gelOculto15 min5 €",
    ]);
  });

  it("una categoría sin servicios lo dice, y es la única que se puede borrar", async () => {
    abrirServicios();

    const sinServicios = await categoria("Cejas");

    expect(within(sinServicios).getByText("Aún no tiene servicios.")).toBeInTheDocument();
    expect(within(sinServicios).getByRole("button", { name: "Borrar Cejas" })).toBeInTheDocument();
    expect(within(await categoria("Manicura")).queryByRole("button", { name: "Borrar Manicura" })).not.toBeInTheDocument();
  });

  it("sin categorías, invita a crear la primera", async () => {
    catalogo = { categorias: [], servicios: [] };
    abrirServicios();

    expect(await screen.findByText("Aún no hay categorías")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ordenar" })).not.toBeInTheDocument();
  });

  it("si no se puede cargar, lo dice y deja reintentarlo", async () => {
    catalogo = "error";
    const { usuaria } = abrirServicios();

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar el catálogo.");
    catalogo = { categorias: [manicura], servicios: [] };
    await usuaria.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await categoria("Manicura")).toBeInTheDocument();
  });
});

describe("Categorías", () => {
  it("crea una categoría, que va la última", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");

    await usuaria.click(screen.getByRole("button", { name: "Nueva categoría" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva categoría" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Pestañas");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear categoría" }));

    expect(await screen.findByText("Categoría creada.")).toBeInTheDocument();
    expect(enviadas).toEqual([["POST tiposervicios", { nombre: "Pestañas" }]]);
    await waitFor(() => expect(nombresDeCategorias()).toEqual(["Manicura", "Pedicura", "Cejas", "Pestañas"]));
  });

  it("no crea una categoría sin nombre", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");

    await usuaria.click(screen.getByRole("button", { name: "Nueva categoría" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva categoría" });
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "   ");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear categoría" }));

    expect(await within(dialogo).findByText("Escribe el nombre.")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Nombre")).toHaveFocus();
    expect(enviadas).toEqual([]);
  });

  it("el nombre de una categoría no pasa de 255 caracteres, como en el backend", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");

    await usuaria.click(screen.getByRole("button", { name: "Nueva categoría" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nueva categoría" });
    await usuaria.click(within(dialogo).getByLabelText("Nombre"));
    await usuaria.paste("a".repeat(256));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear categoría" }));

    expect(await within(dialogo).findByText("El nombre no puede pasar de 255 caracteres.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("renombra una categoría", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: "Renombrar Manicura" }));
    const dialogo = await screen.findByRole("dialog", { name: "Renombrar «Manicura»" });
    const nombre = within(dialogo).getByLabelText("Nombre");
    expect(nombre).toHaveValue("Manicura");
    await usuaria.clear(nombre);
    await usuaria.type(nombre, "Uñas de manos");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Categoría renombrada.")).toBeInTheDocument();
    expect(enviadas).toEqual([["PUT tiposervicios/1", { nombre: "Uñas de manos" }]]);
    expect(await categoria("Uñas de manos")).toBeInTheDocument();
  });

  it("borra una categoría vacía tras confirmarlo", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Cejas")).getByRole("button", { name: "Borrar Cejas" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Borrar la categoría «Cejas»?" });
    expect(enviadas).toEqual([]);
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Sí, borrar" }));

    expect(await screen.findByText("Categoría borrada.")).toBeInTheDocument();
    expect(enviadas).toEqual([["DELETE tiposervicios/3"]]);
    await waitFor(() => expect(nombresDeCategorias()).toEqual(["Manicura", "Pedicura"]));
  });

  it("si la categoría ya no se puede borrar, lo dice", async () => {
    server.use(
      http.delete("*/api/admin/tiposervicios/:id", () =>
        HttpResponse.json({ message: "No se puede borrar una categoría con servicios." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Cejas")).getByRole("button", { name: "Borrar Cejas" }));
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Borrar la categoría «Cejas»?" });
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Sí, borrar" }));

    expect(await screen.findByText("No se puede borrar una categoría con servicios.")).toBeInTheDocument();
  });
});

describe("Servicios", () => {
  it("añade un servicio a una categoría, que sale ya elegida", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Pedicura")).getByRole("button", { name: "Añadir servicio a Pedicura" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo servicio" });
    expect(within(dialogo).getByLabelText("Categoría")).toHaveTextContent("Pedicura");
    expect(within(dialogo).getByRole("switch", { name: "Se puede reservar en la web" })).toBeChecked();
    await usuaria.type(within(dialogo).getByLabelText("Nombre"), "Pedicura spa");
    await usuaria.type(within(dialogo).getByLabelText("Precio (€)"), "32,50");
    await usuaria.type(within(dialogo).getByLabelText("Duración (min)"), "75");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear servicio" }));

    expect(await screen.findByText("Servicio creado.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      [
        "POST servicios",
        { nombre: "Pedicura spa", descripcion: "", precio: 32.5, duracionEnMinutos: 75, tipoServicioId: 2, oculto: false },
      ],
    ]);
  });

  it("edita un servicio y lo oculta a las clientas", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Semipermanente/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Semipermanente»" });
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Semipermanente");
    expect(within(dialogo).getByLabelText("Precio (€)")).toHaveValue("20");
    expect(within(dialogo).getByLabelText("Duración (min)")).toHaveValue("45");
    await usuaria.clear(within(dialogo).getByLabelText("Precio (€)"));
    await usuaria.type(within(dialogo).getByLabelText("Precio (€)"), "22.5");
    await elegirOpcion(usuaria, within(dialogo).getByLabelText("Categoría"), "Pedicura");
    await usuaria.click(within(dialogo).getByRole("switch", { name: "Se puede reservar en la web" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Servicio guardado.")).toBeInTheDocument();
    expect(enviadas).toEqual([
      [
        "PUT servicios/10",
        {
          nombre: "Semipermanente",
          descripcion: "Semipermanente, descripción",
          precio: 22.5,
          duracionEnMinutos: 45,
          tipoServicioId: 2,
          oculto: true,
        },
      ],
    ]);
  });

  it("el interruptor también cambia pulsando su explicación (toda la fila)", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Semipermanente/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Semipermanente»" });
    await usuaria.click(within(dialogo).getByText(/^Si lo apagas/));

    expect(within(dialogo).getByRole("switch", { name: "Se puede reservar en la web" })).not.toBeChecked();
  });

  it("un servicio oculto se puede volver a mostrar", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Retirar gel/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Retirar gel»" });
    const visible = within(dialogo).getByRole("switch", { name: "Se puede reservar en la web" });
    expect(visible).not.toBeChecked();
    await usuaria.click(visible);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(enviadas[0][1].oculto).toBe(false));
  });

  it("no guarda un servicio con datos que no valen, y dice qué falla junto a cada campo", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Pedicura")).getByRole("button", { name: "Añadir servicio a Pedicura" }));
    const dialogo = await screen.findByRole("dialog", { name: "Nuevo servicio" });
    await usuaria.type(within(dialogo).getByLabelText("Precio (€)"), "-3");
    await usuaria.type(within(dialogo).getByLabelText("Duración (min)"), "0");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Crear servicio" }));

    expect(await within(dialogo).findByText("Escribe el nombre.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Escribe el precio en euros, como 20 o 25,50.")).toBeInTheDocument();
    expect(within(dialogo).getByText("La duración es en minutos, al menos 1.")).toBeInTheDocument();
    expect(within(dialogo).getByLabelText("Nombre")).toHaveFocus();
    expect(enviadas).toEqual([]);
  });

  it("el nombre y la descripción no pasan de 255 caracteres, como en el backend", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Semipermanente/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Semipermanente»" });
    for (const campo of ["Nombre", "Descripción (opcional)"]) {
      await usuaria.clear(within(dialogo).getByLabelText(campo));
      await usuaria.click(within(dialogo).getByLabelText(campo));
      await usuaria.paste("a".repeat(256));
    }
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialogo).findByText("El nombre no puede pasar de 255 caracteres.")).toBeInTheDocument();
    expect(within(dialogo).getByText("La descripción no puede pasar de 255 caracteres.")).toBeInTheDocument();
    expect(enviadas).toEqual([]);
  });

  it("si el servicio no se puede guardar, lo dice en el diálogo y no lo cierra", async () => {
    server.use(
      http.put("*/api/admin/servicios/:id", () =>
        HttpResponse.json({ message: "El nombre no puede estar vacío." }, { status: 400 }),
      ),
    );
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Semipermanente/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Semipermanente»" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("El nombre no puede estar vacío.");
    expect(screen.getByRole("dialog", { name: "Editar «Semipermanente»" })).toBeInTheDocument();
  });

  it("borra un servicio tras confirmarlo", async () => {
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Nivelación/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Nivelación»" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Borrar servicio" }));
    expect(enviadas).toEqual([]);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Sí, borrar servicio" }));

    expect(await screen.findByText("Servicio borrado.")).toBeInTheDocument();
    expect(enviadas).toEqual([["DELETE servicios/11"]]);
  });

  it("un servicio con citas no se borra: lo dice dentro del diálogo", async () => {
    server.use(
      http.delete("*/api/admin/servicios/:id", () =>
        HttpResponse.json({ message: "No se puede borrar un servicio con citas." }, { status: 409 }),
      ),
    );
    const { usuaria } = abrirServicios();

    await usuaria.click(within(await categoria("Manicura")).getByRole("button", { name: /^Nivelación/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar «Nivelación»" });
    await usuaria.click(within(dialogo).getByRole("button", { name: "Borrar servicio" }));
    await usuaria.click(within(dialogo).getByRole("button", { name: "Sí, borrar servicio" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("No se puede borrar un servicio con citas.");
  });
});

describe("Ordenar", () => {
  it("con «Ordenar» se mueven las categorías con las flechas; cada movimiento se guarda", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");

    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));
    expect(screen.getByRole("button", { name: "Subir Manicura" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Bajar Cejas" })).toBeDisabled();
    await usuaria.click(screen.getByRole("button", { name: "Bajar Manicura" }));

    expect(nombresDeCategorias()).toEqual(["Pedicura", "Manicura", "Cejas"]);
    expect(screen.getByRole("button", { name: "Bajar Manicura" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Manicura, puesto 2 de 3.");
    await waitFor(() => expect(enviadas).toEqual([["PUT tiposervicios/orden", [2, 1, 3]]]));
  });

  it("al llegar al final, el foco pasa a la otra flecha", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");
    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));

    await usuaria.click(screen.getByRole("button", { name: "Subir Pedicura" }));

    expect(nombresDeCategorias()).toEqual(["Pedicura", "Manicura", "Cejas"]);
    expect(screen.getByRole("button", { name: "Bajar Pedicura" })).toHaveFocus();
  });

  it("se mueve la categoría de la flecha que se pulsa, aunque no sea la primera", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");
    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));

    await usuaria.click(screen.getByRole("button", { name: "Bajar Pedicura" }));

    expect(nombresDeCategorias()).toEqual(["Manicura", "Cejas", "Pedicura"]);
    await waitFor(() => expect(enviadas).toEqual([["PUT tiposervicios/orden", [1, 3, 2]]]));
  });

  it("mover un servicio no toca los de las otras categorías", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");
    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));

    await usuaria.click(screen.getByRole("button", { name: "Subir Nivelación" }));

    const dePedicura = within(await categoria("Pedicura")).getByRole("list", { name: "Servicios de Pedicura" });
    expect(within(dePedicura).getAllByRole("listitem").map((s) => s.textContent)).toEqual([
      expect.stringMatching(/^Pedicura completa/),
    ]);
  });

  it("también se mueven los servicios dentro de su categoría", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");
    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));

    await usuaria.click(screen.getByRole("button", { name: "Subir Retirar gel" }));

    const lista = within(await categoria("Manicura")).getByRole("list", { name: "Servicios de Manicura" });
    expect(within(lista).getAllByRole("listitem").map((s) => s.textContent)).toEqual([
      expect.stringMatching(/^Semipermanente/),
      expect.stringMatching(/^Retirar gel/),
      expect.stringMatching(/^Nivelación/),
    ]);
    await waitFor(() => expect(enviadas).toEqual([["PUT tiposervicios/1/servicios/orden", [10, 12, 11]]]));
  });

  it("mientras se ordena no se edita nada; «Hecho» vuelve a la vista normal", async () => {
    const { usuaria } = abrirServicios();
    await categoria("Manicura");

    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));
    expect(screen.queryByRole("button", { name: "Renombrar Manicura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Semipermanente/ })).not.toBeInTheDocument();
    await usuaria.click(screen.getByRole("button", { name: "Hecho" }));

    expect(screen.queryByRole("button", { name: "Subir Pedicura" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Renombrar Manicura" })).toBeInTheDocument();
  });

  it("si el orden no se puede guardar, lo dice y vuelve a cargar el catálogo", async () => {
    server.use(
      http.put("*/api/admin/tiposervicios/orden", () =>
        HttpResponse.json(
          { message: "La lista no coincide con las categorías actuales. Vuelve a cargar la página." },
          { status: 409 },
        ),
      ),
    );
    const { usuaria } = abrirServicios();
    await categoria("Manicura");
    const cargas = pedidas;
    await usuaria.click(screen.getByRole("button", { name: "Ordenar" }));

    await usuaria.click(screen.getByRole("button", { name: "Bajar Manicura" }));

    expect(
      await screen.findByText("La lista no coincide con las categorías actuales. Vuelve a cargar la página."),
    ).toBeInTheDocument();
    await waitFor(() => expect(pedidas).toBeGreaterThan(cargas));
    await waitFor(() => expect(nombresDeCategorias()).toEqual(["Manicura", "Pedicura", "Cejas"]));
  });
});
