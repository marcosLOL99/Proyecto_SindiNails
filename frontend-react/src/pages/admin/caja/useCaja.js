import { useCallback, useEffect, useState } from "react";

import { cargarCaja } from "@/services/caja";

// La caja de un día (yyyy-MM-dd). Al cambiar de día se olvida la anterior y se descarta su respuesta si llega
// tarde, para no enseñar nunca los cobros de otro día.
export function useCaja(dia) {
  const [caja, setCaja] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    cargarCaja(dia)
      .then((datos) => vigente && setCaja({ dia, ...datos }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [dia, vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  return { caja: caja?.dia === dia ? caja : null, error, recargar };
}
