import { useCallback, useEffect, useState } from "react";
import { isBefore, parseISO, subHours } from "date-fns";

import { cancelarMiCita, listarMisCitas } from "@/services/citas";

// La clienta puede cancelar hasta 12 horas antes de la cita (lo mismo exige el backend).
const HORAS_MINIMAS_PARA_CANCELAR = 12;

export const sePuedeCancelar = (cita) =>
  isBefore(new Date(), subHours(parseISO(cita.fechaHoraInicio), HORAS_MINIMAS_PARA_CANCELAR));

// Las citas de la clienta, separadas en próximas e historial (las pasadas y las canceladas).
// Se cargan cuando hay usuaria y cada vez que cambian sus datos.
export function useMisCitas(usuaria) {
  const [citas, setCitas] = useState([]);
  const [loadingCitas, setLoadingCitas] = useState(true);
  const [errorCitas, setErrorCitas] = useState(null);

  const cargar = useCallback(async () => {
    try {
      setLoadingCitas(true);
      setCitas(await listarMisCitas());
      setErrorCitas(null);
    } catch (error) {
      console.error("Error al obtener las citas:", error);
      setErrorCitas("No se pudieron cargar tus citas. Inténtalo de nuevo más tarde.");
    } finally {
      setLoadingCitas(false);
    }
  }, []);

  useEffect(() => {
    if (usuaria) {
      cargar();
    }
  }, [usuaria, cargar]);

  // Cancela la cita y recarga la lista. Si el backend la rechaza, lanza el error.
  const cancelar = async (cita) => {
    await cancelarMiCita(cita.id);
    cargar();
  };

  // Las próximas, de la más cercana a la más lejana. El historial queda como lo envía el
  // backend: de la más reciente a la más antigua.
  const ahora = new Date();
  const proximasCitas = citas
    .filter((cita) => parseISO(cita.fechaHoraInicio) > ahora && cita.estado !== "CANCELADA")
    .sort((a, b) => parseISO(a.fechaHoraInicio) - parseISO(b.fechaHoraInicio));
  const historialCitas = citas.filter(
    (cita) => parseISO(cita.fechaHoraInicio) <= ahora || cita.estado === "CANCELADA",
  );

  return { proximasCitas, historialCitas, loadingCitas, errorCitas, cancelar };
}
