import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import Dashboard from "./Dashboard.jsx";
import { clienta, iniciarSesionComo, renderizarApp } from "../../test/autenticacion.jsx";

const sindi = { id: 3, nombre: "Sindi", apellidos: "García" };
const cita = (id, fechaHoraInicio, estado, servicio) => ({
  id,
  fechaHoraInicio,
  estado,
  servicio: { id: id + 100, nombre: servicio, precio: 20, duracionEnMinutos: 45 },
  trabajador: sindi,
  cliente: { id: clienta.id, nombre: clienta.nombre, apellidos: clienta.apellidos },
});

// "Ahora" es el lunes 14 de enero de 2030 a las 10:00.
const dentroDeUnaSemana = cita(1, "2030-01-20T11:00:00", "PENDIENTE", "Semipermanente");
const estaTarde = cita(2, "2030-01-14T20:00:00", "CONFIRMADA", "Manicura exprés");
const laSemanaPasada = cita(3, "2030-01-10T10:00:00", "CONFIRMADA", "Pedicura completa");
const cancelada = cita(4, "2030-01-25T10:00:00", "CANCELADA", "Uñas de gel");

let misCitas;
let citasCanceladas;
let perfilEnviado;

const server = setupServer(
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
  http.get("*/api/citas/mis-citas", () => HttpResponse.json(misCitas)),
  http.patch("*/api/citas/:id/cancelar", ({ params }) => {
    citasCanceladas.push(params.id);
    misCitas = misCitas.map((c) => (String(c.id) === params.id ? { ...c, estado: "CANCELADA" } : c));
    return new HttpResponse(null, { status: 200 });
  }),
  http.put("*/api/users/me", async ({ request }) => {
    perfilEnviado = await request.json();
    return HttpResponse.json({ ...clienta, ...perfilEnviado });
  }),
  http.get("*/api/servicios", () => HttpResponse.json([])),
  http.get("*/api/tiposervicios", () => HttpResponse.json([])),
);

let avisos;

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  misCitas = [dentroDeUnaSemana, estaTarde, laSemanaPasada, cancelada];
  citasCanceladas = [];
  perfilEnviado = undefined;
  avisos = vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  iniciarSesionComo("USER");
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const abrirPanel = () => renderizarApp("/dashboard", { dashboard: <Dashboard /> });

// Las secciones no tienen encabezados ni regiones accesibles: se localizan por su título.
// (Para el rediseño: darles un encabezado real y este helper pasa a getByRole("region").)
const seccion = (titulo) => screen.getByText(titulo).parentElement.parentElement;

const fechaDe = (texto) => screen.getByText(new RegExp(texto));

describe("Panel de la clienta", () => {
  it("saluda a la clienta y muestra su perfil", async () => {
    abrirPanel();

    expect(
      await screen.findByRole("heading", { name: "Bienvenida de nuevo, Laura!" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Laura Pérez")).toBeInTheDocument();
    expect(screen.getByText("laura@example.com")).toBeInTheDocument();
    expect(screen.getByText("600111222")).toBeInTheDocument();
  });

  it("si no se pueden cargar sus datos (error que no es 401), lo dice en vez de quedarse cargando", async () => {
    server.use(http.get("*/api/users/me", () => new HttpResponse(null, { status: 500 })));
    abrirPanel();

    expect(
      await screen.findByText("No se pudieron cargar tus datos. Recarga la página o inténtalo más tarde."),
    ).toBeInTheDocument();
  });

  it("separa las próximas citas del historial (las pasadas y las canceladas)", async () => {
    abrirPanel();
    await screen.findByText("Semipermanente");

    const proximas = seccion("Próximas Citas");
    expect(within(proximas).getByText("Semipermanente")).toBeInTheDocument();
    expect(within(proximas).getByText("Manicura exprés")).toBeInTheDocument();
    expect(within(proximas).queryByText("Pedicura completa")).not.toBeInTheDocument();
    expect(within(proximas).queryByText("Uñas de gel")).not.toBeInTheDocument();

    const historial = seccion("Historial de Citas");
    expect(within(historial).getByText("Pedicura completa")).toBeInTheDocument();
    expect(within(historial).getByText("Uñas de gel")).toBeInTheDocument();
    expect(within(historial).getByText("Cancelada")).toBeInTheDocument();
    expect(within(historial).queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();

    expect(fechaDe("domingo, 20 de enero de 2030 a las 11:00h")).toBeInTheDocument();
    expect(within(proximas).getAllByText(/Con Sindi/)).toHaveLength(2);
  });

  it("ordena las próximas citas de la más cercana a la más lejana, y el historial de la más reciente a la más antigua", async () => {
    const pasadoManana = cita(5, "2030-01-16T09:00:00", "CONFIRMADA", "Esmaltado");
    const haceUnMes = cita(6, "2029-12-14T10:00:00", "CONFIRMADA", "Retirada");
    // Como las envía el backend: de la más nueva a la más antigua.
    misCitas = [cancelada, dentroDeUnaSemana, pasadoManana, estaTarde, laSemanaPasada, haceUnMes];
    abrirPanel();
    await screen.findByText("Semipermanente");

    const nombres = (titulo, servicios) =>
      within(seccion(titulo))
        .getAllByText(new RegExp(`^(${servicios.join("|")})$`))
        .map((nodo) => nodo.textContent);
    expect(nombres("Próximas Citas", ["Semipermanente", "Esmaltado", "Manicura exprés"])).toEqual([
      "Manicura exprés",
      "Esmaltado",
      "Semipermanente",
    ]);
    expect(nombres("Historial de Citas", ["Uñas de gel", "Pedicura completa", "Retirada"])).toEqual([
      "Uñas de gel",
      "Pedicura completa",
      "Retirada",
    ]);
  });

  it("sin citas, lo dice en las dos secciones", async () => {
    misCitas = [];
    abrirPanel();

    expect(await screen.findByText("Aún no tienes citas programadas.")).toBeInTheDocument();
    expect(screen.getByText("Aquí aparecerán tus citas completadas.")).toBeInTheDocument();
  });

  it("si no se pueden cargar las citas, muestra el error en las dos secciones", async () => {
    server.use(http.get("*/api/citas/mis-citas", () => new HttpResponse(null, { status: 500 })));
    abrirPanel();

    expect(
      await screen.findAllByText("No se pudieron cargar tus citas. Inténtalo de nuevo más tarde."),
    ).toHaveLength(2);
  });

  it("cancela una cita tras confirmarlo, y la cita pasa al historial como cancelada", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    const botonesCancelar = within(seccion("Próximas Citas")).getAllByRole("button", {
      name: "Cancelar",
    });
    // Van por fecha: la segunda es la de dentro de una semana (la primera, la de esta tarde).
    await usuaria.click(botonesCancelar[1]);
    const dialogo = await screen.findByRole("alertdialog", {
      name: "¿Estás seguro de que quieres cancelar la cita?",
    });
    expect(within(dialogo).getByText(/20 de enero a las 11:00h será cancelada/)).toBeInTheDocument();
    await usuaria.click(within(dialogo).getByRole("button", { name: "Sí, cancelar cita" }));

    await waitFor(() =>
      expect(within(seccion("Historial de Citas")).getByText("Semipermanente")).toBeInTheDocument(),
    );
    expect(citasCanceladas).toEqual(["1"]);
    expect(within(seccion("Próximas Citas")).queryByText("Semipermanente")).not.toBeInTheDocument();
  });

  it("si se arrepiente en la confirmación, no cancela nada", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    await usuaria.click(
      within(seccion("Próximas Citas")).getAllByRole("button", { name: "Cancelar" })[1],
    );
    await usuaria.click(await screen.findByRole("button", { name: "No, mantener cita" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(citasCanceladas).toEqual([]);
  });

  it("no deja cancelar una cita que empieza dentro de menos de 12 horas", async () => {
    abrirPanel();
    await screen.findByText("Semipermanente");

    const [estaTardeBoton, dentroDeUnaSemanaBoton] = within(seccion("Próximas Citas")).getAllByRole(
      "button",
      { name: "Cancelar" },
    );
    expect(dentroDeUnaSemanaBoton).toBeEnabled();
    expect(estaTardeBoton).toBeDisabled();
  });

  it("si el backend rechaza la cancelación, avisa con su mensaje", async () => {
    server.use(
      http.patch("*/api/citas/:id/cancelar", () =>
        HttpResponse.json(
          { message: "No se puede cancelar la cita con menos de 12 horas de antelación." },
          { status: 409 },
        ),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    await usuaria.click(
      within(seccion("Próximas Citas")).getAllByRole("button", { name: "Cancelar" })[1],
    );
    await usuaria.click(await screen.findByRole("button", { name: "Sí, cancelar cita" }));

    await waitFor(() =>
      expect(avisos).toHaveBeenCalledWith(
        "No se puede cancelar la cita con menos de 12 horas de antelación.",
      ),
    );
  });

  it("si la cancelación falla sin mensaje, avisa con un mensaje genérico", async () => {
    server.use(
      http.patch("*/api/citas/:id/cancelar", () => new HttpResponse(null, { status: 500 })),
    );
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    await usuaria.click(
      within(seccion("Próximas Citas")).getAllByRole("button", { name: "Cancelar" })[1],
    );
    await usuaria.click(await screen.findByRole("button", { name: "Sí, cancelar cita" }));

    await waitFor(() => expect(avisos).toHaveBeenCalledWith("No se pudo cancelar la cita."));
  });

  it("edita el perfil: el formulario sale relleno, guarda y el panel muestra los datos nuevos", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    await usuaria.click(await screen.findByRole("button", { name: "Editar Perfil" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Perfil" });
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Laura");
    expect(within(dialogo).getByLabelText("Apellidos")).toHaveValue("Pérez");
    const telefono = within(dialogo).getByLabelText("Teléfono");
    expect(telefono).toHaveValue("600111222");

    await usuaria.clear(telefono);
    await usuaria.type(telefono, "699000111");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar Cambios" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(perfilEnviado).toEqual({ nombre: "Laura", apellidos: "Pérez", telefono: "699000111" });
    expect(screen.getByText("699000111")).toBeInTheDocument();
  });

  it("si cierra el perfil sin guardar, al volver a abrirlo salen sus datos actuales", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    await usuaria.click(await screen.findByRole("button", { name: "Editar Perfil" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Perfil" });
    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "699000111");
    await usuaria.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await usuaria.click(screen.getByRole("button", { name: "Editar Perfil" }));
    const deNuevo = await screen.findByRole("dialog", { name: "Editar Perfil" });
    expect(within(deNuevo).getByLabelText("Teléfono")).toHaveValue("600111222");
    expect(perfilEnviado).toBeUndefined();
  });

  it("no envía el perfil con campos vacíos: lo dice junto a cada uno y lleva el foco al primero", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    await usuaria.click(await screen.findByRole("button", { name: "Editar Perfil" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Perfil" });
    const nombre = within(dialogo).getByLabelText("Nombre");
    const apellidos = within(dialogo).getByLabelText("Apellidos");
    const telefono = within(dialogo).getByLabelText("Teléfono");
    await usuaria.clear(nombre);
    await usuaria.clear(apellidos);
    await usuaria.clear(telefono);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar Cambios" }));

    await waitFor(() => expect(nombre).toHaveAccessibleDescription("Escribe tu nombre."));
    expect(nombre).toBeInvalid();
    expect(nombre).toHaveFocus();
    expect(apellidos).toHaveAccessibleDescription("Escribe tus apellidos.");
    expect(telefono).toHaveAccessibleDescription("Escribe tu teléfono.");
    expect(perfilEnviado).toBeUndefined();
    expect(screen.getByRole("dialog", { name: "Editar Perfil" })).toBeInTheDocument();
  });

  it("si el perfil no se puede guardar, muestra el mensaje del backend y no cierra el formulario", async () => {
    server.use(
      http.put("*/api/users/me", () =>
        HttpResponse.json({ message: "El teléfono no es válido." }, { status: 400 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanel();

    await usuaria.click(await screen.findByRole("button", { name: "Editar Perfil" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar Perfil" });
    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "123");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar Cambios" }));

    expect(await within(dialogo).findByText("El teléfono no es válido.")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Editar Perfil" })).toBeInTheDocument();
    expect(screen.getByText("600111222")).toBeInTheDocument();
  });

  it("desde el panel se puede ir a reservar una cita nueva", async () => {
    const usuaria = userEvent.setup();
    const router = abrirPanel();

    await usuaria.click(await screen.findByRole("link", { name: "Reservar Nueva Cita" }));

    expect(router.state.location.pathname).toBe("/servicios");
  });
});
