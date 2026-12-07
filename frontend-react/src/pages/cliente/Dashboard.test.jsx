import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { addMinutes, format, parseISO } from "date-fns";

import Dashboard from "./Dashboard.jsx";
import { clienta, iniciarSesionComo, renderizarApp, tokenDe } from "../../test/autenticacion.jsx";

const sindi = { id: 3, nombre: "Sindi", apellidos: "García" };
// Como las envía el backend: el fin es el inicio más la duración del servicio (45 min).
const cita = (id, fechaHoraInicio, estado, servicio) => ({
  id,
  fechaHoraInicio,
  fechaHoraFin: format(addMinutes(parseISO(fechaHoraInicio), 45), "yyyy-MM-dd'T'HH:mm:ss"),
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

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  misCitas = [dentroDeUnaSemana, estaTarde, laSemanaPasada, cancelada];
  citasCanceladas = [];
  perfilEnviado = undefined;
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

const seccion = (nombre) => screen.getByRole("region", { name: nombre });
const proximas = () => seccion("Tu próxima cita");
const historial = () => seccion("Historial");

const CANCELAR_LA_DE_DENTRO_DE_UNA_SEMANA = "Cancelar cita del domingo 20 de enero a las 11:00";
const cancelarLaDeDentroDeUnaSemana = async (usuaria) => {
  await usuaria.click(
    within(proximas()).getByRole("button", { name: CANCELAR_LA_DE_DENTRO_DE_UNA_SEMANA }),
  );
  return screen.findByRole("alertdialog", {
    name: "¿Cancelar tu cita del domingo 20 de enero a las 11:00?",
  });
};

const editarMisDatos = async (usuaria) => {
  await usuaria.click(await screen.findByRole("button", { name: "Editar mis datos" }));
  return screen.findByRole("dialog", { name: "Editar mis datos" });
};

describe("Panel de la clienta", () => {
  it("saluda a la clienta y muestra sus datos", async () => {
    abrirPanel();

    expect(await screen.findByRole("heading", { level: 1, name: "Hola, Laura" })).toBeInTheDocument();
    const datos = seccion("Mis datos");
    expect(within(datos).getByText("Laura Pérez")).toBeInTheDocument();
    expect(within(datos).getByText("laura@example.com")).toBeInTheDocument();
    expect(within(datos).getByText("600111222")).toBeInTheDocument();
  });

  it("si no se pueden cargar sus datos (error que no es 401), lo dice en vez de quedarse cargando", async () => {
    server.use(http.get("*/api/users/me", () => new HttpResponse(null, { status: 500 })));
    abrirPanel();

    expect(
      await screen.findByText("No se pudieron cargar tus datos. Recarga la página o inténtalo más tarde."),
    ).toBeInTheDocument();
  });

  it("al llegar desde el login, mientras llegan sus datos dice que está cargando y nunca que han fallado", async () => {
    localStorage.clear();
    let soltarSusDatos;
    const susDatos = new Promise((resolver) => (soltarSusDatos = resolver));
    server.use(
      http.post("*/api/auth/login", () => HttpResponse.json({ token: tokenDe("USER") })),
      http.get("*/api/users/me", async () => {
        await susDatos;
        return HttpResponse.json(clienta);
      }),
    );
    const usuaria = userEvent.setup();
    const router = renderizarApp("/login", { dashboard: <Dashboard /> });

    await usuaria.type(await screen.findByLabelText("Email"), "laura@example.com");
    await usuaria.type(screen.getByLabelText("Contraseña"), "secreta");
    await usuaria.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/dashboard"));
    expect(await screen.findByRole("status")).toHaveTextContent("Cargando tus datos…");
    expect(screen.queryByText(/No se pudieron cargar tus datos/)).not.toBeInTheDocument();

    soltarSusDatos();
    expect(await screen.findByRole("heading", { level: 1, name: "Hola, Laura" })).toBeInTheDocument();
  });

  it("mientras llegan sus citas, dice que las está cargando", async () => {
    let soltarSusCitas;
    const susCitas = new Promise((resolver) => (soltarSusCitas = resolver));
    server.use(
      http.get("*/api/citas/mis-citas", async () => {
        await susCitas;
        return HttpResponse.json(misCitas);
      }),
    );
    abrirPanel();

    expect(await screen.findByText("Cargando tus citas…")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no tienes citas")).not.toBeInTheDocument();
    soltarSusCitas();
    expect(await screen.findByText("Semipermanente")).toBeInTheDocument();
  });

  it("una cita que empieza justo ahora ya va al historial", async () => {
    const justoAhora = cita(8, "2030-01-14T10:00:00", "CONFIRMADA", "Esmaltado");
    misCitas = [dentroDeUnaSemana, justoAhora];
    abrirPanel();
    await screen.findByText("Semipermanente");

    expect(within(historial()).getByText("Esmaltado")).toBeInTheDocument();
    expect(within(proximas()).queryByText("Esmaltado")).not.toBeInTheDocument();
  });

  it("destaca la próxima cita y separa las siguientes del historial (las pasadas y las canceladas)", async () => {
    abrirPanel();
    await screen.findByText("Semipermanente");

    // La más cercana es la de esta tarde: día, hora, servicio, trabajadora y hora de fin.
    expect(within(proximas()).getByText("Lunes, 14 de enero")).toBeInTheDocument();
    expect(within(proximas()).getByText("20:00")).toBeInTheDocument();
    expect(within(proximas()).getByText("Manicura exprés")).toBeInTheDocument();
    expect(within(proximas()).getByText("con Sindi, hasta las 20:45")).toBeInTheDocument();

    expect(within(proximas()).getByRole("heading", { name: "Más adelante" })).toBeInTheDocument();
    expect(within(proximas()).getByText("Semipermanente")).toBeInTheDocument();
    expect(within(proximas()).queryByText("Pedicura completa")).not.toBeInTheDocument();
    expect(within(proximas()).queryByText("Uñas de gel")).not.toBeInTheDocument();

    expect(within(historial()).getByText("Pedicura completa")).toBeInTheDocument();
    expect(within(historial()).getByText("Uñas de gel")).toBeInTheDocument();
    expect(within(historial()).getByText("Cancelada")).toBeInTheDocument();
    expect(within(historial()).queryByRole("button", { name: /Cancelar/ })).not.toBeInTheDocument();
  });

  it("con una sola cita próxima, no muestra «Más adelante»", async () => {
    misCitas = [dentroDeUnaSemana, laSemanaPasada];
    abrirPanel();

    expect(await within(await screen.findByRole("region", { name: "Tu próxima cita" })).findByText("Semipermanente")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Más adelante" })).not.toBeInTheDocument();
  });

  it("ordena las próximas citas de la más cercana a la más lejana, y el historial de la más reciente a la más antigua", async () => {
    const pasadoManana = cita(5, "2030-01-16T09:00:00", "CONFIRMADA", "Esmaltado");
    const haceUnMes = cita(6, "2029-12-14T10:00:00", "CONFIRMADA", "Retirada");
    // Como las envía el backend: de la más nueva a la más antigua.
    misCitas = [cancelada, dentroDeUnaSemana, pasadoManana, estaTarde, laSemanaPasada, haceUnMes];
    abrirPanel();
    await screen.findByText("Semipermanente");

    const nombres = (region, servicios) =>
      within(region)
        .getAllByText(new RegExp(`^(${servicios.join("|")})$`))
        .map((nodo) => nodo.textContent);
    expect(nombres(proximas(), ["Semipermanente", "Esmaltado", "Manicura exprés"])).toEqual([
      "Manicura exprés",
      "Esmaltado",
      "Semipermanente",
    ]);
    expect(nombres(historial(), ["Uñas de gel", "Pedicura completa", "Retirada"])).toEqual([
      "Uñas de gel",
      "Pedicura completa",
      "Retirada",
    ]);
  });

  it("sin citas, invita a reservar y el historial dice que aparecerán ahí", async () => {
    misCitas = [];
    const usuaria = userEvent.setup();
    const router = abrirPanel();

    expect(await screen.findByText("Todavía no tienes citas")).toBeInTheDocument();
    expect(within(historial()).getByText("Aquí aparecerán tus citas completadas.")).toBeInTheDocument();

    await usuaria.click(within(proximas()).getByRole("link", { name: "Reservar cita" }));
    expect(router.state.location.pathname).toBe("/servicios");
  });

  it("sin citas próximas pero con historial, dice que no tiene citas pendientes", async () => {
    misCitas = [laSemanaPasada];
    abrirPanel();

    expect(await screen.findByText("No tienes citas pendientes")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no tienes citas")).not.toBeInTheDocument();
    expect(within(proximas()).getByRole("link", { name: "Reservar cita" })).toBeInTheDocument();
  });

  it("las citas de otro año llevan el año en la fecha", async () => {
    const haceUnMes = cita(6, "2029-12-14T10:00:00", "CONFIRMADA", "Retirada");
    misCitas = [dentroDeUnaSemana, laSemanaPasada, haceUnMes];
    abrirPanel();
    await screen.findByText("Retirada");

    expect(within(historial()).getByText("Viernes, 14 de diciembre de 2029")).toBeInTheDocument();
    expect(within(historial()).getByText("Jueves, 10 de enero")).toBeInTheDocument();
  });

  it("el botón y la confirmación de cancelar dicen el año si la cita es de otro año", async () => {
    const elAnoQueViene = cita(7, "2031-01-20T11:00:00", "CONFIRMADA", "Retirada");
    misCitas = [elAnoQueViene, dentroDeUnaSemana];
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Retirada");

    await usuaria.click(
      within(proximas()).getByRole("button", { name: "Cancelar cita del lunes 20 de enero de 2031 a las 11:00" }),
    );
    expect(
      await screen.findByRole("alertdialog", { name: "¿Cancelar tu cita del lunes 20 de enero de 2031 a las 11:00?" }),
    ).toBeInTheDocument();
  });

  it("si no se pueden cargar las citas, lo dice una vez", async () => {
    server.use(http.get("*/api/citas/mis-citas", () => new HttpResponse(null, { status: 500 })));
    abrirPanel();

    expect(
      await screen.findAllByText("No se pudieron cargar tus citas. Inténtalo de nuevo más tarde."),
    ).toHaveLength(1);
  });

  it("cancela una cita tras confirmarlo: lo dice, y la cita pasa al historial como cancelada", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    const dialogo = await cancelarLaDeDentroDeUnaSemana(usuaria);
    expect(within(dialogo).getByText("Semipermanente con Sindi.")).toBeInTheDocument();
    await usuaria.click(within(dialogo).getByRole("button", { name: "Cancelar la cita" }));

    const aviso = await within(proximas()).findByRole("status");
    expect(aviso).toHaveTextContent("Has cancelado tu cita del domingo 20 de enero a las 11:00.");
    // El botón de cancelar ya no existe: el foco pasa al aviso, para no perderse.
    expect(aviso).toHaveFocus();
    await waitFor(() => expect(within(historial()).getByText("Semipermanente")).toBeInTheDocument());
    expect(citasCanceladas).toEqual(["1"]);
    expect(within(proximas()).queryByText("Semipermanente")).not.toBeInTheDocument();
  });

  it("si se arrepiente en la confirmación, no cancela nada", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    const dialogo = await cancelarLaDeDentroDeUnaSemana(usuaria);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Mantener la cita" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(citasCanceladas).toEqual([]);
  });

  it("una cita que empieza dentro de menos de 12 horas no se cancela aquí: dice que se llame al salón", async () => {
    abrirPanel();
    await screen.findByText("Semipermanente");

    expect(
      within(proximas()).queryByRole("button", { name: "Cancelar cita del lunes 14 de enero a las 20:00" }),
    ).not.toBeInTheDocument();
    expect(within(proximas()).getByText(/Quedan menos de 12 horas/)).toBeInTheDocument();
    expect(within(proximas()).getByRole("link", { name: "674 13 22 33" })).toHaveAttribute(
      "href",
      "tel:+34674132233",
    );
    expect(
      within(proximas()).getByRole("button", { name: CANCELAR_LA_DE_DENTRO_DE_UNA_SEMANA }),
    ).toBeEnabled();
  });

  it("una cita ya pagada no se cancela aquí: dice que se llame al salón", async () => {
    misCitas = [
      { ...dentroDeUnaSemana, estado: "COMPLETADA", cobro: { importe: 20, metodoPago: "BIZUM", fechaHora: "2030-01-13T18:00:00" } },
    ];
    abrirPanel();
    await screen.findByText("Semipermanente");

    expect(
      within(proximas()).queryByRole("button", { name: CANCELAR_LA_DE_DENTRO_DE_UNA_SEMANA }),
    ).not.toBeInTheDocument();
    expect(within(proximas()).getByText(/Ya está pagada/)).toBeInTheDocument();
    expect(within(proximas()).getByRole("link", { name: "674 13 22 33" })).toHaveAttribute(
      "href",
      "tel:+34674132233",
    );
  });

  it("si el backend rechaza la cancelación, lo dice con su mensaje", async () => {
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

    const dialogo = await cancelarLaDeDentroDeUnaSemana(usuaria);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Cancelar la cita" }));

    expect(await within(proximas()).findByRole("alert")).toHaveTextContent(
      "No se puede cancelar la cita con menos de 12 horas de antelación.",
    );
  });

  it("si la cancelación falla sin mensaje, lo dice con un mensaje genérico", async () => {
    server.use(
      http.patch("*/api/citas/:id/cancelar", () => new HttpResponse(null, { status: 500 })),
    );
    const usuaria = userEvent.setup();
    abrirPanel();
    await screen.findByText("Semipermanente");

    const dialogo = await cancelarLaDeDentroDeUnaSemana(usuaria);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Cancelar la cita" }));

    const aviso = await within(proximas()).findByRole("alert");
    expect(aviso).toHaveTextContent("No se pudo cancelar la cita.");
    await waitFor(() => expect(aviso).toHaveFocus());
  });

  it("edita sus datos: el formulario sale relleno, guarda y el panel muestra los datos nuevos", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    const dialogo = await editarMisDatos(usuaria);
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("Laura");
    expect(within(dialogo).getByLabelText("Apellidos")).toHaveValue("Pérez");
    const telefono = within(dialogo).getByLabelText("Teléfono");
    expect(telefono).toHaveValue("600111222");

    await usuaria.clear(telefono);
    await usuaria.type(telefono, "699000111");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(perfilEnviado).toEqual({ nombre: "Laura", apellidos: "Pérez", telefono: "699000111" });
    expect(within(seccion("Mis datos")).getByText("699000111")).toBeInTheDocument();
  });

  it("si cierra sus datos sin guardar, al volver a abrirlos salen los actuales", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    const dialogo = await editarMisDatos(usuaria);
    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "699000111");
    await usuaria.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const deNuevo = await editarMisDatos(usuaria);
    expect(within(deNuevo).getByLabelText("Teléfono")).toHaveValue("600111222");
    expect(perfilEnviado).toBeUndefined();
  });

  it("no envía sus datos con campos vacíos: lo dice junto a cada uno y lleva el foco al primero", async () => {
    const usuaria = userEvent.setup();
    abrirPanel();

    const dialogo = await editarMisDatos(usuaria);
    const nombre = within(dialogo).getByLabelText("Nombre");
    const apellidos = within(dialogo).getByLabelText("Apellidos");
    const telefono = within(dialogo).getByLabelText("Teléfono");
    await usuaria.clear(nombre);
    await usuaria.clear(apellidos);
    await usuaria.clear(telefono);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(nombre).toHaveAccessibleDescription("Escribe tu nombre."));
    expect(nombre).toBeInvalid();
    expect(nombre).toHaveFocus();
    expect(apellidos).toHaveAccessibleDescription("Escribe tus apellidos.");
    expect(telefono).toHaveAccessibleDescription("Escribe tu teléfono.");
    expect(perfilEnviado).toBeUndefined();
    expect(screen.getByRole("dialog", { name: "Editar mis datos" })).toBeInTheDocument();
  });

  it("si sus datos no se pueden guardar, muestra el mensaje del backend y no cierra el formulario", async () => {
    server.use(
      http.put("*/api/users/me", () =>
        HttpResponse.json({ message: "El teléfono no es válido." }, { status: 400 }),
      ),
    );
    const usuaria = userEvent.setup();
    abrirPanel();

    const dialogo = await editarMisDatos(usuaria);
    await usuaria.clear(within(dialogo).getByLabelText("Teléfono"));
    await usuaria.type(within(dialogo).getByLabelText("Teléfono"), "123");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("El teléfono no es válido.");
    expect(screen.getByRole("dialog", { name: "Editar mis datos" })).toBeInTheDocument();
    // Con el diálogo abierto, el resto de la página queda oculto a la accesibilidad (hidden).
    const misDatos = screen.getByRole("region", { name: "Mis datos", hidden: true });
    expect(within(misDatos).getByText("600111222")).toBeInTheDocument();
  });

  it("mientras se guardan sus datos el botón dice «Guardando…»; si falla sin mensaje, da uno genérico", async () => {
    let soltarLaRespuesta;
    const respuesta = new Promise((resolver) => (soltarLaRespuesta = resolver));
    server.use(
      http.put("*/api/users/me", async () => {
        await respuesta;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const usuaria = userEvent.setup();
    abrirPanel();

    const dialogo = await editarMisDatos(usuaria);
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar cambios" }));
    expect(await within(dialogo).findByRole("button", { name: "Guardando…" })).toBeDisabled();
    soltarLaRespuesta();

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Error al actualizar el perfil.");
  });

  it("desde el panel se puede ir a reservar una cita nueva", async () => {
    const usuaria = userEvent.setup();
    const router = abrirPanel();

    await screen.findByRole("heading", { level: 1, name: "Hola, Laura" });
    await usuaria.click(within(screen.getByRole("main")).getAllByRole("link", { name: "Reservar cita" })[0]);

    expect(router.state.location.pathname).toBe("/servicios");
  });
});
