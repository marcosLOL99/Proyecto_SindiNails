import { useCallback, useEffect, useState } from "react";

import { listarClientas } from "@/services/clientas";

// Las clientas del panel, por orden alfabético de nombre completo.
export function useClientas() {
  const [clientas, setClientas] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    listarClientas()
      .then((lista) => {
        if (vigente) {
          const nombre = (c) => [c.nombre, c.apellidos].filter(Boolean).join(" ");
          setClientas([...lista].sort((a, b) => nombre(a).localeCompare(nombre(b), "es")));
        }
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  return { clientas, error, recargar };
}
