import { useEffect, useState } from "react";
import { format } from "date-fns";

import { diasNoDisponibles, huecosLibres, reservarCita } from "@/services/citas";
import { obtenerServicio } from "@/services/servicios";
import { listarTrabajadorasActivas } from "@/services/trabajadoras";

// La reserva de un servicio, paso a paso: trabajadora → día → hora → confirmar.
// Cambiar de trabajadora obliga a volver a elegir el día; cambiar de día, la hora.
export function useReserva(servicioId) {
  const [servicio, setServicio] = useState(null);
  const [trabajadores, setTrabajadores] = useState([]);
  const [horasDisponibles, setHorasDisponibles] = useState([]);
  const [diasBloqueados, setDiasBloqueados] = useState([]);
  const [mesVisible, setMesVisible] = useState(new Date());

  const [trabajadora, setTrabajadora] = useState(null);
  const [dia, setDia] = useState(null);
  const [hora, setHora] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loadingHoras, setLoadingHoras] = useState(false);
  const [errorHoras, setErrorHoras] = useState(null);
  const [loadingDias, setLoadingDias] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const cargar = async () => {
      try {
        setLoading(true);
        const [datosDelServicio, trabajadoras] = await Promise.all([
          obtenerServicio(servicioId),
          listarTrabajadorasActivas(),
        ]);
        setServicio(datosDelServicio);
        setTrabajadores(trabajadoras);
        setError(null);
      } catch (err) {
        console.error("Error al cargar datos para la reserva:", err);
        setError("No se pudo cargar la información para la reserva. Por favor, vuelve a intentarlo.");
      } finally {
        setLoading(false);
      }
    };

    cargar();
  }, [servicioId]);

  useEffect(() => {
    if (!trabajadora) {
      return;
    }
    const cargarDiasBloqueados = async () => {
      setLoadingDias(true);
      try {
        const dias = await diasNoDisponibles({
          trabajadorId: trabajadora.id,
          servicioId,
          anio: mesVisible.getFullYear(),
          mes: mesVisible.getMonth() + 1,
        });
        setDiasBloqueados(dias.map((fecha) => new Date(fecha + "T00:00:00")));
      } catch (err) {
        console.error("Error al cargar días no disponibles:", err);
      } finally {
        setLoadingDias(false);
      }
    };
    cargarDiasBloqueados();
  }, [trabajadora, servicioId, mesVisible]);

  useEffect(() => {
    if (!trabajadora || !dia) {
      return;
    }
    const cargarHoras = async () => {
      setLoadingHoras(true);
      setErrorHoras(null);
      setHorasDisponibles([]);
      setHora(null);
      try {
        setHorasDisponibles(
          await huecosLibres({
            trabajadorId: trabajadora.id,
            servicioId,
            fecha: format(dia, "yyyy-MM-dd"),
          }),
        );
      } catch (err) {
        console.error("Error al cargar horas disponibles:", err);
        // Solo en el paso de la hora: la clienta conserva lo elegido y puede probar con otro día.
        setErrorHoras("No se pudieron cargar los horarios. Inténtalo de nuevo.");
      } finally {
        setLoadingHoras(false);
      }
    };
    cargarHoras();
  }, [trabajadora, dia, servicioId]);

  const elegirTrabajadora = (nueva) => {
    setTrabajadora(nueva);
    setDia(null);
    setHora(null);
    setHorasDisponibles([]);
  };

  // Reserva la cita elegida (hora local del salón, sin zona). Si falla, lanza el error.
  const confirmar = async () => {
    setEnviando(true);
    try {
      await reservarCita({
        idServicio: servicio.id,
        idTrabajador: trabajadora.id,
        fechaHoraInicio: `${format(dia, "yyyy-MM-dd")}T${hora}:00`,
      });
    } finally {
      setEnviando(false);
    }
  };

  return {
    servicio,
    trabajadores,
    diasBloqueados,
    mesVisible,
    setMesVisible,
    horasDisponibles,
    trabajadora,
    elegirTrabajadora,
    dia,
    setDia,
    hora,
    setHora,
    loading,
    error,
    loadingHoras,
    errorHoras,
    loadingDias,
    enviando,
    confirmar,
  };
}
