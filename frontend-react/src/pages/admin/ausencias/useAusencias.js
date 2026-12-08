import { useCallback, useEffect, useState } from "react";

import { borrarAusencia, crearAusencia, listarAusenciasDe, listarFestivos } from "@/services/ausencias";
import { listarTrabajadoras } from "@/services/trabajadoras";

// El equipo, los cierres del salón y las ausencias de todas las trabajadoras (cada una con su trabajadora).
// Al recargar tras un cambio, lo de antes sigue a la vista hasta que llega lo nuevo.
export function useAusencias() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const [equipo, cierres] = await Promise.all([listarTrabajadoras(), listarFestivos()]);
        const deCadaUna = await Promise.all(equipo.map((t) => listarAusenciasDe(t.id)));
        const ausencias = deCadaUna.flatMap((lista, i) => lista.map((a) => ({ ...a, trabajadora: equipo[i] })));
        if (vigente) setDatos({ equipo, cierres, ausencias });
      } catch {
        if (vigente) setError(true);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [version]);

  const recargar = useCallback(() => {
    setError(false);
    setVersion((v) => v + 1);
  }, []);

  return {
    ...(datos ?? { equipo: null, cierres: null, ausencias: null }),
    error,
    recargar,
    // Lanzan el error del backend.
    crear: async (periodo) => {
      await crearAusencia(periodo);
      recargar();
    },
    borrar: async (id) => {
      await borrarAusencia(id);
      recargar();
    },
  };
}
