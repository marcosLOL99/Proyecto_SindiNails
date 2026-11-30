import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import {
  abrirPanelAdmin,
  elegirOpcion,
  filaCon,
  sesionDeAdministradora,
} from "../../test/panelAdmin.jsx";

const sindi = { id: 3, nombre: "Sindi", apellidos: "García", activo: true };
const marta = { id: 4, nombre: "Marta", apellidos: "López", activo: true };
const turno = (id, fecha, horaInicio, horaFin) => ({
  id,
  trabajadorId: 3,
  trabajadorNombre: "Sindi",
  fecha,
  horaInicio,
  horaFin,
});

let turnosDeSindi;
let semanaEnviada;
let turnosBorrados;

const server = setupServer(
  sesionDeAdministradora(),
  http.get("*/api/admin/trabajadores", () => HttpResponse.json([sindi, marta])),
  http.get("*/api/admin/trabajadores/:id/turnos", ({ params }) =>
    HttpResponse.json(params.id === "3" ? turnosDeSindi : []),
  ),
  http.post("*/api/admin/turnos/batch", async ({ request }) => {
    semanaEnviada = await request.json();
    turnosDeSindi = [...turnosDeSindi, turno(60, "2030-01-21", "10:00:00", "18:00:00")];
    return HttpResponse.json([]);
  }),
  http.delete("*/api/admin/turnos/:id", ({ params }) => {
    turnosBorrados.push(params.id);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-14T10:00:00"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  turnosDeSindi = [
    turno(50, "2030-01-14", "09:00:00", "14:00:00"),
    turno(51, "2030-01-15", "10:00:00", "18:00:00"),
    turno(52, "2030-01-08", "09:00:00", "13:00:00"),
  ];
  semanaEnviada = undefined;
  turnosBorrados = [];
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const diaDeLaSemana = (nombre) => screen.getByRole("checkbox", { name: nombre });

describe("Panel: turnos", () => {
  it("muestra los turnos de la primera trabajadora, agrupados por semana", async () => {
    abrirPanelAdmin("/admin/turnos");

    expect(await screen.findByText("Turnos de Sindi")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Semana del 14 de enero" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Semana del 7 de enero" })).toBeInTheDocument();
    expect(filaCon("lunes, 14 de enero")).toHaveTextContent("09:00:0014:00:00");
    expect(filaCon("martes, 15 de enero")).toHaveTextContent("10:00:0018:00:00");
  });

  it("al elegir otra trabajadora, muestra sus turnos", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });

    await elegirOpcion(usuaria, screen.getByLabelText("Selecciona un trabajador"), "Marta López");

    expect(await screen.findByText("Turnos de Marta")).toBeInTheDocument();
    expect(await screen.findByText("Este trabajador no tiene turnos asignados.")).toBeInTheDocument();
  });

  it("guarda los turnos de una semana: el horario del lunes se copia a los días activos", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });

    await usuaria.click(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
    expect(within(dialogo).getByText("Semana del 14/01/30 al 20/01/30")).toBeInTheDocument();

    await usuaria.click(diaDeLaSemana("lunes"));
    await usuaria.click(diaDeLaSemana("martes"));
    // Cada día tiene sus campos "Inicio" y "Fin", en orden de lunes (0) a domingo (6).
    await usuaria.type(within(dialogo).getAllByLabelText("Inicio")[0], "10:00");
    await usuaria.type(within(dialogo).getAllByLabelText("Fin")[0], "18:00");
    expect(within(dialogo).getAllByLabelText("Inicio")[1]).toHaveValue("10:00");
    expect(within(dialogo).getAllByLabelText("Fin")[1]).toHaveValue("18:00");
    await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const diaLibre = {
      activo: false,
      horaInicio: "",
      horaFin: "",
      horaInicioDescanso: null,
      horaFinDescanso: null,
    };
    const diaDe10a18 = {
      activo: true,
      horaInicio: "10:00",
      horaFin: "18:00",
      horaInicioDescanso: null,
      horaFinDescanso: null,
    };
    expect(semanaEnviada).toEqual({
      trabajadorId: "3",
      fechaInicioSemana: "2030-01-14",
      horarios: {
        0: diaDe10a18,
        1: diaDe10a18,
        2: diaLibre,
        3: diaLibre,
        4: diaLibre,
        5: diaLibre,
        6: diaLibre,
      },
    });
    expect(await screen.findByRole("heading", { name: "Semana del 21 de enero" })).toBeInTheDocument();
  });

  it("borra un turno tras confirmarlo", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });

    await usuaria.click(
      screen.getByRole("button", { name: "Eliminar turno del lunes, 14 de enero" }),
    );
    const confirmacion = await screen.findByRole("alertdialog", { name: "¿Estás seguro?" });
    await usuaria.click(within(confirmacion).getByRole("button", { name: "Eliminar" }));

    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /lunes, 14 de enero/ })).not.toBeInTheDocument(),
    );
    expect(turnosBorrados).toEqual(["50"]);
    expect(filaCon("martes, 15 de enero")).toBeInTheDocument();
  });

  it("al borrar el último turno de una semana, la semana desaparece", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 7 de enero" });

    await usuaria.click(
      screen.getByRole("button", { name: "Eliminar turno del martes, 8 de enero" }),
    );
    await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Semana del 7 de enero" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("heading", { name: "Semana del 14 de enero" })).toBeInTheDocument();
  });

  it("desmarcar el lunes no desactiva los demás días", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });

    await usuaria.click(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ }));
    await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
    await usuaria.click(diaDeLaSemana("lunes"));
    await usuaria.click(diaDeLaSemana("martes"));
    await usuaria.click(diaDeLaSemana("lunes"));

    expect(diaDeLaSemana("lunes")).not.toBeChecked();
    expect(diaDeLaSemana("martes")).toBeChecked();
  });

  it("las horas de otro día que no es el lunes no se copian a los demás", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });

    await usuaria.click(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
    await usuaria.click(diaDeLaSemana("martes"));
    await usuaria.click(diaDeLaSemana("miércoles"));
    await usuaria.type(within(dialogo).getAllByLabelText("Inicio")[1], "11:00");

    expect(within(dialogo).getAllByLabelText("Inicio")[1]).toHaveValue("11:00");
    expect(within(dialogo).getAllByLabelText("Inicio")[2]).toHaveValue("");
  });

  it("al volver a abrir el formulario de la semana, empieza vacío", async () => {
    const usuaria = userEvent.setup();
    abrirPanelAdmin("/admin/turnos");
    await screen.findByRole("heading", { name: "Semana del 14 de enero" });
    const abrir = () =>
      usuaria.click(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ }));

    await abrir();
    await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
    await usuaria.click(diaDeLaSemana("lunes"));
    await usuaria.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await abrir();
    await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
    expect(diaDeLaSemana("lunes")).not.toBeChecked();
  });

  it("sin trabajadoras, la página no avisa de ningún error", async () => {
    let pedidas = false;
    server.use(
      http.get("*/api/admin/trabajadores", () => {
        pedidas = true;
        return HttpResponse.json([]);
      }),
    );
    abrirPanelAdmin("/admin/turnos");

    await waitFor(() => expect(pedidas).toBe(true));
    await new Promise((resolver) => setTimeout(resolver, 100));
    expect(screen.queryByText("No se pudieron cargar las trabajadoras.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ })).toBeDisabled();
  });

  describe("errores (antes solo se escribían en la consola)", () => {
    const guardarLunesDe10a18 = async (usuaria) => {
      await usuaria.click(screen.getByRole("button", { name: /Añadir\/Editar Turnos de una Semana/ }));
      const dialogo = await screen.findByRole("dialog", { name: "Gestionar Turnos para la Semana" });
      await usuaria.click(diaDeLaSemana("lunes"));
      await usuaria.type(within(dialogo).getAllByLabelText("Inicio")[0], "10:00");
      await usuaria.type(within(dialogo).getAllByLabelText("Fin")[0], "18:00");
      await usuaria.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    };

    const borrarElTurnoDelLunes = async (usuaria) => {
      await usuaria.click(
        screen.getByRole("button", { name: "Eliminar turno del lunes, 14 de enero" }),
      );
      await usuaria.click(await screen.findByRole("button", { name: "Eliminar" }));
    };

    it("si no se pueden cargar las trabajadoras, lo dice", async () => {
      server.use(
        http.get("*/api/admin/trabajadores", () => new HttpResponse(null, { status: 500 })),
      );
      abrirPanelAdmin("/admin/turnos");

      expect(await screen.findByText("No se pudieron cargar las trabajadoras.")).toBeInTheDocument();
    });

    it("si no se pueden cargar los turnos, lo dice", async () => {
      server.use(
        http.get("*/api/admin/trabajadores/:id/turnos", () => new HttpResponse(null, { status: 500 })),
      );
      abrirPanelAdmin("/admin/turnos");

      expect(await screen.findByText("No se pudieron cargar los turnos.")).toBeInTheDocument();
    });

    it("si no se pueden cargar los turnos de otra trabajadora, no se quedan los de la anterior", async () => {
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });

      server.use(
        http.get("*/api/admin/trabajadores/:id/turnos", () => new HttpResponse(null, { status: 500 })),
      );
      await elegirOpcion(usuaria, screen.getByLabelText("Selecciona un trabajador"), "Marta López");

      expect(await screen.findByText("No se pudieron cargar los turnos.")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Semana del 14 de enero" })).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Eliminar turno del lunes, 14 de enero" }),
      ).not.toBeInTheDocument();
    });

    it("si los turnos de la anterior llegan tarde, se muestran los de la trabajadora elegida", async () => {
      let soltarLosDeSindi;
      const losDeSindi = new Promise((resolver) => (soltarLosDeSindi = resolver));
      server.use(
        http.get("*/api/admin/trabajadores/:id/turnos", async ({ params }) => {
          if (params.id === "3") {
            await losDeSindi;
            return HttpResponse.json(turnosDeSindi);
          }
          return HttpResponse.json([]);
        }),
      );
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");

      await screen.findByText("Turnos de Sindi");
      await elegirOpcion(usuaria, screen.getByLabelText("Selecciona un trabajador"), "Marta López");
      expect(await screen.findByText("Este trabajador no tiene turnos asignados.")).toBeInTheDocument();
      soltarLosDeSindi();

      await new Promise((resolver) => setTimeout(resolver, 50));
      expect(screen.getByText("Este trabajador no tiene turnos asignados.")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Semana del 14 de enero" })).not.toBeInTheDocument();
    });

    it("si tras guardar la semana no se pueden recargar los turnos, lo dice", async () => {
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });
      server.use(
        http.get("*/api/admin/trabajadores/:id/turnos", () => new HttpResponse(null, { status: 500 })),
      );

      await guardarLunesDe10a18(usuaria);

      expect(await screen.findByText("No se pudieron cargar los turnos.")).toBeInTheDocument();
    });

    it("si no se puede guardar la semana (409), muestra el mensaje y no cierra el formulario", async () => {
      server.use(
        http.post("*/api/admin/turnos/batch", () =>
          HttpResponse.json(
            {
              message:
                "Hay citas sin cancelar que quedarían fuera del horario de la trabajadora. Muévelas o cancélalas antes.",
            },
            { status: 409 },
          ),
        ),
      );
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });

      await guardarLunesDe10a18(usuaria);

      expect(
        await screen.findByText(
          "Hay citas sin cancelar que quedarían fuera del horario de la trabajadora. Muévelas o cancélalas antes.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("dialog", { name: "Gestionar Turnos para la Semana" }),
      ).toBeInTheDocument();
    });

    it("si guardar la semana falla sin mensaje, muestra uno genérico", async () => {
      server.use(
        http.post("*/api/admin/turnos/batch", () => new HttpResponse(null, { status: 500 })),
      );
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });

      await guardarLunesDe10a18(usuaria);

      expect(await screen.findByText("No se pudieron guardar los turnos.")).toBeInTheDocument();
    });

    it("si no se puede borrar un turno (409), muestra el mensaje y el turno sigue", async () => {
      server.use(
        http.delete("*/api/admin/turnos/:id", () =>
          HttpResponse.json(
            {
              message:
                "Hay citas sin cancelar que quedarían fuera del horario de la trabajadora. Muévelas o cancélalas antes.",
            },
            { status: 409 },
          ),
        ),
      );
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });

      await borrarElTurnoDelLunes(usuaria);

      expect(
        await screen.findByText(
          "Hay citas sin cancelar que quedarían fuera del horario de la trabajadora. Muévelas o cancélalas antes.",
        ),
      ).toBeInTheDocument();
      expect(filaCon("lunes, 14 de enero")).toBeInTheDocument();
    });

    it("si borrar un turno falla sin mensaje, muestra uno genérico", async () => {
      server.use(
        http.delete("*/api/admin/turnos/:id", () => new HttpResponse(null, { status: 500 })),
      );
      const usuaria = userEvent.setup();
      abrirPanelAdmin("/admin/turnos");
      await screen.findByRole("heading", { name: "Semana del 14 de enero" });

      await borrarElTurnoDelLunes(usuaria);

      expect(await screen.findByText("No se pudo eliminar el turno.")).toBeInTheDocument();
    });
  });
});
