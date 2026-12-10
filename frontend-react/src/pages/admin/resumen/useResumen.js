import { useCallback, useEffect, useState } from "react";

import { cargarAgenda } from "@/services/agenda";
import { obtenerAvisos } from "@/services/avisos";
import { cargarCaja } from "@/services/caja";

// Lo que necesita la portada del panel, todo a la vez: los avisos, la caja de hoy y la agenda de hoy y mañana
// (yyyy-MM-dd). Lo que llega tarde (al reintentar o al desmontar) se descarta.
export function useResumen(hoy, manana) {
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    Promise.all([obtenerAvisos(), cargarCaja(hoy), cargarAgenda({ desde: hoy, hasta: manana })])
      .then(([avisos, caja, agenda]) => vigente && setResumen({ avisos, caja, agenda }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [hoy, manana, vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  return { resumen, error, recargar };
}
