import { useEffect, useState } from "react";
import { format } from "date-fns";

import { diasNoDisponibles, huecosLibres, reservarCita } from "@/services/citas";
import { obtenerServicio } from "@/services/servicios";
import { listarTrabajadorasActivas } from "@/services/trabajadoras";

// La reserva de un servicio, paso a paso: trabajadora → día → hora → confirmar.
// Solo se ofrecen las trabajadoras que hacen el servicio; si es una sola, ya sale elegida.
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
  // Cambia para volver a pedir las horas del mismo día (cuando la elegida ya está cogida).
  const [recargasDeHoras, setRecargasDeHoras] = useState(0);

  useEffect(() => {
    const cargar = async () => {
      try {
        setLoading(true);
        const [datosDelServicio, trabajadoras] = await Promise.all([
          obtenerServicio(servicioId),
          listarTrabajadorasActivas(servicioId),
        ]);
        setServicio(datosDelServicio);
        setTrabajadores(trabajadoras);
        if (trabajadoras.length === 1) {
          setTrabajadora(trabajadoras[0]);
        }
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
    // Nunca se quedan los días de otra trabajadora u otro mes, ni si su respuesta llega tarde.
    let vigente = true;
    const cargarDiasBloqueados = async () => {
      setLoadingDias(true);
      setDiasBloqueados([]);
      try {
        const dias = await diasNoDisponibles({
          trabajadorId: trabajadora.id,
          servicioId,
          anio: mesVisible.getFullYear(),
          mes: mesVisible.getMonth() + 1,
        });
        if (vigente) {
          setDiasBloqueados(dias.map((fecha) => new Date(fecha + "T00:00:00")));
        }
      } catch (err) {
        console.error("Error al cargar días no disponibles:", err);
      } finally {
        if (vigente) {
          setLoadingDias(false);
        }
      }
    };
    cargarDiasBloqueados();
    return () => {
      vigente = false;
    };
  }, [trabajadora, servicioId, mesVisible]);

  useEffect(() => {
    if (!trabajadora || !dia) {
      return;
    }
    // Si la respuesta de un día anterior llega tarde, se descarta.
    let vigente = true;
    const cargarHoras = async () => {
      setLoadingHoras(true);
      setErrorHoras(null);
      setHorasDisponibles([]);
      setHora(null);
      try {
        const horas = await huecosLibres({
          trabajadorId: trabajadora.id,
          servicioId,
          fecha: format(dia, "yyyy-MM-dd"),
        });
        if (vigente) {
          setHorasDisponibles(horas);
        }
      } catch (err) {
        console.error("Error al cargar horas disponibles:", err);
        // Solo en el paso de la hora: la clienta conserva lo elegido y puede probar con otro día.
        if (vigente) {
          setErrorHoras("No se pudieron cargar los horarios. Inténtalo de nuevo.");
        }
      } finally {
        if (vigente) {
          setLoadingHoras(false);
        }
      }
    };
    cargarHoras();
    return () => {
      vigente = false;
    };
  }, [trabajadora, dia, servicioId, recargasDeHoras]);

  const elegirTrabajadora = (nueva) => {
    setTrabajadora(nueva);
    setDia(null);
    setHora(null);
    setHorasDisponibles([]);
  };

  // Reserva la cita elegida (hora local del salón, sin zona). Si falla, lanza el error.
  // Si la hora ya no está libre (409), recarga las de ese día para que la clienta elija otra.
  const confirmar = async () => {
    setEnviando(true);
    try {
      await reservarCita({
        idServicio: servicio.id,
        idTrabajador: trabajadora.id,
        fechaHoraInicio: `${format(dia, "yyyy-MM-dd")}T${hora}:00`,
      });
    } catch (err) {
      if (err.response?.status === 409) {
        setRecargasDeHoras((n) => n + 1);
      }
      throw err;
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
