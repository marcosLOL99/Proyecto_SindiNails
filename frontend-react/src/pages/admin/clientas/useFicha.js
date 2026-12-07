import { useCallback, useEffect, useState } from "react";

import { fichaDeClienta } from "@/services/clientas";

// La ficha de una clienta. error: null, "no-existe" (404) u "otro". Al cambiar de clienta se olvida la anterior
// y se descarta su respuesta si llega tarde.
export function useFicha(id) {
  const [ficha, setFicha] = useState(null);
  const [error, setError] = useState(null);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(null);
    fichaDeClienta(id)
      .then((datos) => vigente && setFicha({ id, ...datos }))
      .catch((e) => vigente && setError(e.response?.status === 404 ? "no-existe" : "otro"));
    return () => {
      vigente = false;
    };
  }, [id, vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  return { ficha: ficha?.id === id ? ficha : null, error, recargar };
}
