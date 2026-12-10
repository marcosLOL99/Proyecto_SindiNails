import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { clienta, iniciarSesionComo, renderizarApp } from "../../test/autenticacion.jsx";

const semipermanente = {
  id: 10,
  nombre: "Semipermanente",
  descripcion: "Esmalte que dura tres semanas.",
  precio: 20,
  duracionEnMinutos: 45,
  tipoServicio: { id: 1, nombre: "Manos" },
};
const sindi = { id: 3, nombre: "Sindi", apellidos: "García" };
const marta = { id: 4, nombre: "Marta", apellidos: "López" };

let citaEnviada;
let consultasDeTrabajadoras;
let consultasDeDias;
let consultasDeHuecos;

const server = setupServer(
  http.get("*/api/users/me", () => HttpResponse.json(clienta)),
  http.get("*/api/servicios/:id", () => HttpResponse.json(semipermanente)),
  http.get("*/api/trabajadores", ({ request }) => {
    consultasDeTrabajadoras.push(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json([sindi, marta]);
  }),
  http.get("*/api/citas/dias-no-disponibles", ({ request }) => {
    consultasDeDias.push(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json(["2030-01-16"]);
  }),
  http.get("*/api/citas/disponibilidad", ({ request }) => {
    consultasDeHuecos.push(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json(["10:00", "10:15"]);
  }),
  http.post("*/api/citas", async ({ request }) => {
    citaEnviada = await request.json();
    return HttpResponse.json({ id: 99 }, { status: 201 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  // Solo se falsea la fecha: los temporizadores siguen siendo reales para user-event.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  consultasDeDias = [];
  consultasDeHuecos = [];
  consultasDeTrabajadoras = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  iniciarSesionComo("USER");
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  citaEnviada = undefined;
});
afterAll(() => server.close());

const dia = (nombre) => screen.getByRole("button", { name: nombre });

const elegirTrabajadoraYDia = async (usuaria) => {
  await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));
  await usuaria.click(dia("martes, 15 de enero de 2030"));
};

const elegirHuecoDeLas1015 = async (usuaria) => {
  await elegirTrabajadoraYDia(usuaria);
  await usuaria.click(await screen.findByRole("button", { name: "10:15" }));
};

describe("ReservarCita", () => {
  it("la clienta elige trabajadora, día y hora, reserva y ve su cita confirmada", async () => {
    const usuaria = userEvent.setup();
    const router = renderizarApp("/reservar/10");

    expect(await screen.findByRole("heading", { name: "Semipermanente" })).toBeInTheDocument();
    await elegirHuecoDeLas1015(usuaria);

    expect(consultasDeHuecos).toEqual([
      { trabajadorId: "3", servicioId: "10", fecha: "2030-01-15" },
    ]);
    // El resumen muestra la hora de fin según la duración del servicio (45 min).
    const resumen = screen.getByRole("complementary", { name: "Tu cita" });
    expect(within(resumen).getByText("de 10:15 a 11:00")).toBeInTheDocument();
    expect(within(resumen).getByText("Martes, 15 de enero")).toBeInTheDocument();

    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));

    expect(await screen.findByRole("heading", { name: "Tu cita está reservada" })).toHaveFocus();
    expect(screen.getByText("Semipermanente con Sindi")).toBeInTheDocument();
    expect(screen.getByText("Martes, 15 de enero, de 10:15 a 11:00")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/reservar/10");
    expect(citaEnviada).toEqual({
      idServicio: 10,
      idTrabajador: 3,
      fechaHoraInicio: "2030-01-15T10:15:00",
    });

    await usuaria.click(screen.getByRole("link", { name: "Ver mis citas" }));

    expect(await screen.findByRole("heading", { name: "Mi panel" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dashboard");
  });

  it("mientras se envía la reserva, el botón dice que está reservando y no se puede pulsar otra vez", async () => {
    let soltarLaReserva;
    const reserva = new Promise((resolver) => (soltarLaReserva = resolver));
    let reservasEnviadas = 0;
    server.use(
      http.post("*/api/citas", async () => {
        reservasEnviadas++;
        await reserva;
        return HttpResponse.json({ id: 99 }, { status: 201 });
      }),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));

    const boton = await screen.findByRole("button", { name: "Reservando…" });
    expect(boton).toBeDisabled();
    await usuaria.click(boton);
    soltarLaReserva();

    expect(await screen.findByRole("heading", { name: "Tu cita está reservada" })).toBeInTheDocument();
    expect(reservasEnviadas).toBe(1);
  });

  it("separa las horas libres en mañana y tarde", async () => {
    server.use(
      http.get("*/api/citas/disponibilidad", () => HttpResponse.json(["10:00", "13:45", "14:00", "16:30"])),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirTrabajadoraYDia(usuaria);

    const manana = await screen.findByRole("group", { name: "Mañana" });
    const tarde = screen.getByRole("group", { name: "Tarde" });
    const horasDe = (grupo) => within(grupo).getAllByRole("button").map((b) => b.textContent);
    expect(horasDe(manana)).toEqual(["10:00", "13:45"]);
    expect(horasDe(tarde)).toEqual(["14:00", "16:30"]);
  });

  it("si solo hay horas de mañana, no muestra el grupo de la tarde", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirTrabajadoraYDia(usuaria);

    expect(await screen.findByRole("group", { name: "Mañana" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Tarde" })).not.toBeInTheDocument();
  });

  it("al elegir el día con el teclado, el foco se queda en ese día", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");
    await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));
    await waitFor(() => expect(screen.queryByText("Comprobando los días libres…")).not.toBeInTheDocument());

    dia("martes, 15 de enero de 2030").focus();
    await usuaria.keyboard("{Enter}");

    expect(await screen.findByRole("button", { name: "10:15" })).toBeInTheDocument();
    expect(dia(/martes, 15 de enero de 2030/)).toHaveFocus();
  });

  it("no se puede confirmar hasta elegir una hora", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    expect(await screen.findByRole("button", { name: "Reservar" })).toBeDisabled();
    await elegirTrabajadoraYDia(usuaria);
    expect(await screen.findByRole("button", { name: "10:15" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar" })).toBeDisabled();
  });

  it("el calendario no deja elegir días pasados ni los días no disponibles de la trabajadora", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));

    await waitFor(() => expect(dia("miércoles, 16 de enero de 2030")).toBeDisabled());
    expect(consultasDeDias).toContainEqual({
      trabajadorId: "3",
      servicioId: "10",
      anio: "2030",
      mes: "1",
    });
    expect(dia("domingo, 13 de enero de 2030")).toBeDisabled();
    expect(dia("Hoy, lunes, 14 de enero de 2030")).toBeEnabled();
    expect(dia("martes, 15 de enero de 2030")).toBeEnabled();
  });

  it("al cambiar de mes, pide los días no disponibles de ese mes", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));
    await usuaria.click(screen.getByRole("button", { name: "Mes siguiente" }));

    await waitFor(() =>
      expect(consultasDeDias).toContainEqual({
        trabajadorId: "3",
        servicioId: "10",
        anio: "2030",
        mes: "2",
      }),
    );
  });

  it("si ese día no hay huecos, lo dice", async () => {
    server.use(http.get("*/api/citas/disponibilidad", () => HttpResponse.json([])));
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirTrabajadoraYDia(usuaria);

    expect(await screen.findByText("No quedan horas libres este día. Prueba con otro.")).toBeInTheDocument();
  });

  it("al cambiar de trabajadora, hay que volver a elegir el día", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Marta" }));

    expect(screen.queryByRole("button", { name: "10:15" })).not.toBeInTheDocument();
    expect(screen.queryByText("de 10:15 a 11:00")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar" })).toBeDisabled();
  });

  it("volver a pulsar el día elegido no lo desmarca: se conservan el día y la hora", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(dia("martes, 15 de enero de 2030"));

    expect(screen.getByRole("heading", { name: "¿A qué hora?" })).toBeInTheDocument();
    const resumen = screen.getByRole("complementary", { name: "Tu cita" });
    expect(within(resumen).getByText("Martes, 15 de enero")).toBeInTheDocument();
    expect(within(resumen).getByText("de 10:15 a 11:00")).toBeInTheDocument();
  });

  it("la profesional y la hora elegidas se anuncian como pulsadas", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);

    expect(screen.getByRole("button", { name: "Sindi" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Marta" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "10:15" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "10:00" })).toHaveAttribute("aria-pressed", "false");
  });

  it("el resumen dice lo que falta por elegir", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    const resumen = await screen.findByRole("complementary", { name: "Tu cita" });
    expect(within(resumen).getByText("Elige con quién, qué día y a qué hora.")).toBeInTheDocument();
    await usuaria.click(screen.getByRole("button", { name: "Sindi" }));
    expect(within(resumen).getByText("Elige qué día y a qué hora.")).toBeInTheDocument();
    await usuaria.click(dia("martes, 15 de enero de 2030"));
    expect(within(resumen).getByText("Elige a qué hora.")).toBeInTheDocument();
  });

  it("el calendario está en español: botones de mes y título del mes", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));

    expect(screen.getByRole("button", { name: "Mes anterior" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mes siguiente" })).toBeInTheDocument();
    expect(screen.getByText("Enero de 2030")).toBeInTheDocument();
  });

  it("al cambiar de día, hay que volver a elegir la hora", async () => {
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(dia("jueves, 17 de enero de 2030"));

    await waitFor(() => expect(consultasDeHuecos).toHaveLength(2));
    expect(await screen.findByRole("button", { name: "10:15" })).toBeInTheDocument();
    expect(screen.queryByText("de 10:15 a 11:00")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar" })).toBeDisabled();
  });

  it("si las horas del día anterior llegan tarde, se muestran las del día elegido", async () => {
    let soltarLasDel15;
    const lasDel15 = new Promise((resolver) => (soltarLasDel15 = resolver));
    server.use(
      http.get("*/api/citas/disponibilidad", async ({ request }) => {
        if (new URL(request.url).searchParams.get("fecha") === "2030-01-15") {
          await lasDel15;
          return HttpResponse.json(["10:00", "10:15"]);
        }
        return HttpResponse.json(["11:00"]);
      }),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirTrabajadoraYDia(usuaria);
    await usuaria.click(dia("jueves, 17 de enero de 2030"));
    expect(await screen.findByRole("button", { name: "11:00" })).toBeInTheDocument();
    soltarLasDel15();

    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.getByRole("button", { name: "11:00" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "10:15" })).not.toBeInTheDocument();
  });

  describe("quién hace el servicio", () => {
  it("solo ofrece a las profesionales que hacen el servicio", async () => {
    renderizarApp("/reservar/10");

    expect(await screen.findByRole("button", { name: "Sindi" })).toBeInTheDocument();
    expect(consultasDeTrabajadoras).not.toHaveLength(0);
    expect(consultasDeTrabajadoras.every((c) => c.servicioId === "10")).toBe(true);
  });

  it("si solo lo hace una, ya sale elegida y se puede pasar directa al día", async () => {
    server.use(http.get("*/api/trabajadores", () => HttpResponse.json([marta])));
    renderizarApp("/reservar/10");

    expect(await screen.findByRole("button", { name: "Marta" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("button", { name: "martes, 15 de enero de 2030" })).toBeInTheDocument();
    await waitFor(() => expect(consultasDeDias).not.toHaveLength(0));
    expect(consultasDeDias.every((c) => c.trabajadorId === "4")).toBe(true);
  });

  it("si ahora no lo hace nadie, lo dice y da el teléfono del salón", async () => {
    server.use(http.get("*/api/trabajadores", () => HttpResponse.json([])));
    renderizarApp("/reservar/10");

    const aviso = await screen.findByText(/Ahora mismo este servicio no se puede reservar por la web: llámanos al/);
    expect(within(aviso).getByRole("link", { name: "674 13 22 33" })).toHaveAttribute("href", "tel:+34674132233");
    expect(screen.queryByRole("button", { name: "Reservar" })).not.toBeInTheDocument();
  });
});
describe("días no disponibles al cambiar de trabajadora", () => {
    const diasDe = (porTrabajadora) =>
      http.get("*/api/citas/dias-no-disponibles", ({ request }) =>
        porTrabajadora(new URL(request.url).searchParams.get("trabajadorId")),
      );

    it("si no se pueden cargar los de la nueva, no se quedan los de la anterior", async () => {
      server.use(
        diasDe((id) =>
          id === "3" ? HttpResponse.json(["2030-01-16"]) : new HttpResponse(null, { status: 500 }),
        ),
      );
      const usuaria = userEvent.setup();
      renderizarApp("/reservar/10");

      await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));
      await waitFor(() => expect(dia("miércoles, 16 de enero de 2030")).toBeDisabled());
      await usuaria.click(screen.getByRole("button", { name: "Marta" }));

      await waitFor(() => expect(dia("miércoles, 16 de enero de 2030")).toBeEnabled());
    });

    it("si los de la anterior llegan tarde, se descartan", async () => {
      let soltarLosDeSindi;
      const losDeSindi = new Promise((resolver) => (soltarLosDeSindi = resolver));
      let pedidosDeMarta = 0;
      server.use(
        diasDe(async (id) => {
          if (id === "3") {
            await losDeSindi;
            return HttpResponse.json(["2030-01-16"]);
          }
          pedidosDeMarta++;
          return HttpResponse.json([]);
        }),
      );
      const usuaria = userEvent.setup();
      renderizarApp("/reservar/10");

      await usuaria.click(await screen.findByRole("button", { name: "Sindi" }));
      await usuaria.click(screen.getByRole("button", { name: "Marta" }));
      await waitFor(() => expect(pedidosDeMarta).toBe(1));
      soltarLosDeSindi();

      await new Promise((resolver) => setTimeout(resolver, 50));
      expect(dia("miércoles, 16 de enero de 2030")).toBeEnabled();
    });
  });

  it("si el hueco ya no está libre (409), lo dice con el mensaje del backend, se queda en la reserva y recarga las horas de ese día", async () => {
    let huecosDel15 = ["10:00", "10:15"];
    server.use(
      http.get("*/api/citas/disponibilidad", ({ request }) => {
        consultasDeHuecos.push(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json(huecosDel15);
      }),
      http.post("*/api/citas", () => {
        // Otra clienta se ha llevado las 10:15 mientras esta elegía.
        huecosDel15 = ["10:00"];
        return HttpResponse.json(
          { message: "El trabajador no está disponible en el horario seleccionado." },
          { status: 409 },
        );
      }),
    );
    const usuaria = userEvent.setup();
    const router = renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El trabajador no está disponible en el horario seleccionado.",
    );
    expect(router.state.location.pathname).toBe("/reservar/10");
    await waitFor(() => expect(consultasDeHuecos).toHaveLength(2));
    expect(consultasDeHuecos[1]).toEqual({ trabajadorId: "3", servicioId: "10", fecha: "2030-01-15" });
    expect(await screen.findByRole("button", { name: "10:00" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "10:15" })).not.toBeInTheDocument();
    // La hora elegida ya no existe: hay que elegir otra para poder reservar.
    expect(screen.queryByText("de 10:15 a 11:00")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar" })).toBeDisabled();
  });

  it("tras un aviso de error, elegir otra hora lo retira", async () => {
    server.use(
      http.post("*/api/citas", () =>
        HttpResponse.json({ message: "El trabajador no está disponible en el horario seleccionado." }, { status: 409 }),
      ),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    // Tras el 409 se recargan las horas: se elige otra cuando ya han llegado.
    await waitFor(() => expect(consultasDeHuecos).toHaveLength(2));
    await waitFor(() => expect(screen.queryByText("Buscando horas libres…")).not.toBeInTheDocument());
    await usuaria.click(screen.getByRole("button", { name: "10:00" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("si la hora vuelve a estar cogida en un segundo intento, también se recargan las horas", async () => {
    server.use(
      http.post("*/api/citas", () =>
        HttpResponse.json({ message: "El trabajador no está disponible en el horario seleccionado." }, { status: 409 }),
      ),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));
    await waitFor(() => expect(consultasDeHuecos).toHaveLength(2));
    await usuaria.click(await screen.findByRole("button", { name: "10:00" }));
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:00" }));

    await waitFor(() => expect(consultasDeHuecos).toHaveLength(3));
  });

  it("si la reserva falla sin mensaje, lo dice con un mensaje genérico y conserva la hora elegida", async () => {
    server.use(http.post("*/api/citas", () => new HttpResponse(null, { status: 500 })));
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirHuecoDeLas1015(usuaria);
    await usuaria.click(screen.getByRole("button", { name: "Reservar a las 10:15" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo confirmar la reserva. El horario podría no estar ya disponible.",
    );
    // No es un 409: la hora puede seguir libre, así que se puede volver a intentar.
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(consultasDeHuecos).toHaveLength(1);
    expect(screen.getByText("de 10:15 a 11:00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar a las 10:15" })).toBeEnabled();
  });

  it("si no se puede cargar el servicio, muestra un mensaje de error", async () => {
    server.use(http.get("*/api/servicios/:id", () => new HttpResponse(null, { status: 404 })));
    renderizarApp("/reservar/10");

    expect(
      await screen.findByText(
        "No se pudo cargar la información para la reserva. Por favor, vuelve a intentarlo.",
      ),
    ).toBeInTheDocument();
  });

  it("si fallan los huecos de un día, lo dice en ese paso y la clienta puede probar con otro día", async () => {
    server.use(
      http.get("*/api/citas/disponibilidad", ({ request }) =>
        new URL(request.url).searchParams.get("fecha") === "2030-01-15"
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json(["10:00", "10:15"]),
      ),
    );
    const usuaria = userEvent.setup();
    renderizarApp("/reservar/10");

    await elegirTrabajadoraYDia(usuaria);

    expect(
      await screen.findByText("No se pudieron cargar los horarios. Inténtalo de nuevo."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sindi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservar" })).toBeDisabled();
    expect(screen.queryByText("No quedan horas libres este día. Prueba con otro.")).not.toBeInTheDocument();

    await usuaria.click(dia("jueves, 17 de enero de 2030"));

    expect(await screen.findByRole("button", { name: "10:15" })).toBeInTheDocument();
    expect(
      screen.queryByText("No se pudieron cargar los horarios. Inténtalo de nuevo."),
    ).not.toBeInTheDocument();
  });
});
