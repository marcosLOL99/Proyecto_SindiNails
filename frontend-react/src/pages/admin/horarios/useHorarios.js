import { useCallback, useEffect, useState } from "react";
import { addDays, format, parseISO } from "date-fns";

import { cambiarDia, guardarHorario, listarDias, obtenerHorario, volverAlHorarioHabitual } from "@/services/horarios";
import { listarTrabajadoras } from "@/services/trabajadoras";

// Las trabajadoras que pueden recibir citas (las únicas con horario que importe).
export function useEquipoActivo() {
  const [equipo, setEquipo] = useState(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    listarTrabajadoras()
      .then((todas) => vigente && setEquipo(todas.filter((t) => t.activo)))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [version]);

  const recargar = useCallback(() => {
    setError(false);
    setVersion((v) => v + 1);
  }, []);

  return { equipo, error, recargar };
}

// El horario habitual de una trabajadora y sus días de la semana que empieza el lunes `lunes` ("yyyy-MM-dd").
// Quien lo usa se vuelve a montar al cambiar de trabajadora (key); al cambiar de semana no se enseñan los días de
// la anterior, y una respuesta que llega tarde se descarta. Al recargar tras un cambio, lo de antes sigue a la vista
// hasta que llega lo nuevo (así el foco no se pierde).
export function useHorarioDe(trabajadoraId, lunes) {
  const [horario, setHorario] = useState({ valor: null, error: false });
  const [versionHorario, setVersionHorario] = useState(0);
  const [dias, setDias] = useState({ de: null, valor: null, error: false });
  const [versionDias, setVersionDias] = useState(0);

  useEffect(() => {
    let vigente = true;
    obtenerHorario(trabajadoraId)
      .then((valor) => vigente && setHorario({ valor, error: false }))
      .catch(() => vigente && setHorario({ valor: null, error: true }));
    return () => {
      vigente = false;
    };
  }, [trabajadoraId, versionHorario]);

  useEffect(() => {
    let vigente = true;
    const domingo = format(addDays(parseISO(lunes), 6), "yyyy-MM-dd");
    listarDias(trabajadoraId, lunes, domingo)
      .then((valor) => vigente && setDias({ de: lunes, valor, error: false }))
      .catch(() => vigente && setDias({ de: lunes, valor: null, error: true }));
    return () => {
      vigente = false;
    };
  }, [trabajadoraId, lunes, versionDias]);

  const diasDeEstaSemana = dias.de === lunes ? dias : { valor: null, error: false };
  const recargarDias = () => setVersionDias((v) => v + 1);

  return {
    horario: horario.valor,
    errorDelHorario: horario.error,
    recargarHorario: () => {
      setHorario({ valor: null, error: false });
      setVersionHorario((v) => v + 1);
    },
    dias: diasDeEstaSemana.valor,
    errorDeLosDias: diasDeEstaSemana.error,
    recargarDias: () => {
      setDias({ de: null, valor: null, error: false });
      recargarDias();
    },
    // Las operaciones lanzan el error del backend.
    guardar: async (nuevo) => {
      const guardado = await guardarHorario(trabajadoraId, nuevo);
      setHorario({ valor: guardado, error: false });
      recargarDias();
    },
    cambiar: async (fecha, tramos) => {
      await cambiarDia(trabajadoraId, fecha, tramos);
      recargarDias();
    },
    volverAlHabitual: async (fecha) => {
      await volverAlHorarioHabitual(trabajadoraId, fecha);
      recargarDias();
    },
  };
}
