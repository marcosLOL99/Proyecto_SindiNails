import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";

import { borrarCita, listarCitas } from "@/services/citas";
import { listarTrabajadoras } from "@/services/trabajadoras";

const mismoDia = (fechaHora, dia) => format(new Date(fechaHora), "yyyy-MM-dd") === format(dia, "yyyy-MM-dd");

// Las citas del panel con sus filtros (día y trabajadora) y el borrado.
export function useGestionCitas() {
  const [citas, setCitas] = useState([]);
  const [trabajadores, setTrabajadores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTrabajador, setSelectedTrabajador] = useState("");

  // Devuelve si se han podido cargar.
  const recargar = useCallback(async () => {
    try {
      setLoading(true);
      const [todasLasCitas, trabajadoras] = await Promise.all([listarCitas(), listarTrabajadoras()]);
      setCitas(todasLasCitas);
      setTrabajadores(trabajadoras);
      setError(null);
      return true;
    } catch (err) {
      setError("No se pudieron cargar los datos. Por favor, inténtalo de nuevo más tarde.");
      console.error(err);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const limpiarFiltros = () => {
    setSelectedDate(null);
    setSelectedTrabajador("");
  };

  // Borra la cita y recarga la lista. Si el backend la rechaza, lanza el error.
  const borrar = async (id) => {
    await borrarCita(id);
    recargar();
  };

  const filteredCitas = citas
    .filter((cita) => !selectedDate || mismoDia(cita.fechaHoraInicio, selectedDate))
    .filter((cita) => !selectedTrabajador || cita.trabajador.id === parseInt(selectedTrabajador));

  return {
    filteredCitas,
    trabajadores,
    loading,
    error,
    selectedDate,
    setSelectedDate,
    selectedTrabajador,
    setSelectedTrabajador,
    limpiarFiltros,
    recargar,
    borrar,
  };
}
