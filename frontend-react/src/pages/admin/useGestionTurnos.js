import { useCallback, useEffect, useState } from "react";
import { format, startOfWeek } from "date-fns";
import { toast } from "sonner";

import { borrarTurno, guardarSemanaDeTurnos, listarTurnosDe } from "@/services/turnos";
import { listarTrabajadoras } from "@/services/trabajadoras";

// Agrupa los turnos por la semana (de lunes a domingo) en la que caen: { "yyyy-MM-dd": [...] }.
export const agruparPorSemana = (turnos) =>
  turnos.reduce((semanas, turno) => {
    const lunes = format(startOfWeek(new Date(turno.fecha), { weekStartsOn: 1 }), "yyyy-MM-dd");
    (semanas[lunes] ??= []).push(turno);
    return semanas;
  }, {});

// Los turnos de la trabajadora elegida en el panel (por defecto, la primera), agrupados por
// semana, con el guardado de una semana y el borrado de un turno.
export function useGestionTurnos() {
  const [trabajadores, setTrabajadores] = useState([]);
  const [trabajadorSeleccionado, setTrabajadorSeleccionado] = useState(null);
  const [turnosPorSemana, setTurnosPorSemana] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listarTrabajadoras()
      .then((trabajadoras) => {
        setTrabajadores(trabajadoras);
        if (trabajadoras.length > 0) {
          setTrabajadorSeleccionado(trabajadoras[0].id.toString());
        }
      })
      .catch(() => toast.error("No se pudieron cargar las trabajadoras."));
  }, []);

  const cargarTurnos = useCallback(
    () => listarTurnosDe(trabajadorSeleccionado).then((turnos) => setTurnosPorSemana(agruparPorSemana(turnos))),
    [trabajadorSeleccionado],
  );

  // Al cambiar de trabajadora se quitan los turnos de la anterior, y si su respuesta llega
  // tarde se descarta: nunca se ven (ni se borran) turnos de otra trabajadora.
  useEffect(() => {
    if (!trabajadorSeleccionado) {
      return;
    }
    let vigente = true;
    setTurnosPorSemana({});
    setLoading(true);
    listarTurnosDe(trabajadorSeleccionado)
      .then((turnos) => vigente && setTurnosPorSemana(agruparPorSemana(turnos)))
      .catch(() => vigente && toast.error("No se pudieron cargar los turnos."))
      .finally(() => vigente && setLoading(false));
    return () => {
      vigente = false;
    };
  }, [trabajadorSeleccionado]);

  // Guarda la semana y vuelve a cargar los turnos. Si el backend la rechaza, lanza el error.
  const guardarSemana = async (semana) => {
    await guardarSemanaDeTurnos(semana);
    if (trabajadorSeleccionado) {
      cargarTurnos().catch(() => toast.error("No se pudieron cargar los turnos."));
    }
  };

  // Borra el turno y lo quita de la lista. Si el backend lo rechaza, lanza el error.
  const borrar = async (id) => {
    await borrarTurno(id);
    setTurnosPorSemana((semanas) => {
      const resto = {};
      for (const [lunes, turnos] of Object.entries(semanas)) {
        const quedan = turnos.filter((t) => t.id !== id);
        if (quedan.length > 0) {
          resto[lunes] = quedan;
        }
      }
      return resto;
    });
  };

  return {
    trabajadores,
    trabajadorSeleccionado,
    setTrabajadorSeleccionado,
    turnosPorSemana,
    loading,
    guardarSemana,
    borrar,
  };
}
