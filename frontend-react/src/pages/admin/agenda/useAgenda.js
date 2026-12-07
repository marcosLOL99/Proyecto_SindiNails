import { useCallback, useEffect, useState } from "react";

import { cargarAgenda } from "@/services/agenda";

// La agenda de unos días (yyyy-MM-dd). Al cambiar de días se olvida la anterior y se descarta su respuesta
// si llega tarde, para no pintar nunca los datos de otros días.
export function useAgenda(desde, hasta) {
  const [agenda, setAgenda] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    cargarAgenda({ desde, hasta })
      .then((datos) => vigente && setAgenda({ desde, hasta, ...datos }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [desde, hasta, vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);
  const deEstosDias = agenda?.desde === desde && agenda?.hasta === hasta ? agenda : null;

  return { agenda: deEstosDias, error, recargar };
}
