import { useState } from "react";
import { format, startOfWeek } from "date-fns";

const DIA_LIBRE = {
  activo: false,
  horaInicio: "",
  horaFin: "",
  horaInicioDescanso: "",
  horaFinDescanso: "",
};

// Los 7 días de la semana, de lunes (0) a domingo (6).
const semanaLibre = () => Array.from({ length: 7 }, () => ({ ...DIA_LIBRE }));

// El formulario de los turnos de una semana. Las horas que se ponen el lunes se copian a
// los demás días que ya estén activos.
export function useSemanaDeTurnos() {
  const [semanaSeleccionada, setSemanaSeleccionada] = useState(new Date());
  const [horariosSemana, setHorariosSemana] = useState(semanaLibre);

  const empezarSemana = (fecha) => {
    setSemanaSeleccionada(fecha);
    setHorariosSemana(semanaLibre());
  };

  const cambiarHorario = (indice, campo, valor) => {
    const horarios = [...horariosSemana];
    horarios[indice] = { ...horarios[indice], [campo]: valor };

    if (indice === 0 && campo !== "activo") {
      for (let i = 1; i < horarios.length; i++) {
        if (horarios[i].activo) {
          horarios[i] = { ...horarios[i], [campo]: valor };
        }
      }
    }

    setHorariosSemana(horarios);
  };

  // Lo que espera el backend: los horarios por día y el lunes de la semana. Un descanso
  // vacío se envía como null.
  const semanaParaGuardar = (trabajadorId) => ({
    trabajadorId,
    fechaInicioSemana: format(startOfWeek(semanaSeleccionada, { weekStartsOn: 1 }), "yyyy-MM-dd"),
    horarios: horariosSemana.reduce((porDia, horario, indice) => {
      porDia[indice] = {
        ...horario,
        horaInicioDescanso: horario.horaInicioDescanso || null,
        horaFinDescanso: horario.horaFinDescanso || null,
      };
      return porDia;
    }, {}),
  });

  return {
    semanaSeleccionada,
    setSemanaSeleccionada,
    horariosSemana,
    empezarSemana,
    cambiarHorario,
    semanaParaGuardar,
  };
}
