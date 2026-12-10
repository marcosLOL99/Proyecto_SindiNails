import { useEffect, useState } from "react";

import { obtenerInforme } from "@/services/informes";

// El informe de un periodo y el del periodo con el que se compara, a la vez. Al cambiar de periodo no se enseña el
// anterior, y una respuesta que llega tarde se descarta.
export function useInforme(periodo, comparacion) {
  const { desde, hasta, agrupar } = periodo;
  const { desde: desdeAntes, hasta: hastaAntes, agrupar: agruparAntes } = comparacion;
  const clave = [desde, hasta, agrupar, desdeAntes, hastaAntes, agruparAntes].join("/");
  const [estado, setEstado] = useState({ de: null, informe: null, anterior: null, error: false });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    Promise.all([
      obtenerInforme({ desde, hasta, agrupar }),
      obtenerInforme({ desde: desdeAntes, hasta: hastaAntes, agrupar: agruparAntes }),
    ])
      .then(([informe, anterior]) => vigente && setEstado({ de: clave, informe, anterior, error: false }))
      .catch(() => vigente && setEstado({ de: clave, informe: null, anterior: null, error: true }));
    return () => {
      vigente = false;
    };
  }, [clave, desde, hasta, agrupar, desdeAntes, hastaAntes, agruparAntes, version]);

  const deEste = estado.de === clave ? estado : { informe: null, anterior: null, error: false };
  return {
    informe: deEste.informe,
    anterior: deEste.anterior,
    error: deEste.error,
    recargar: () => {
      setEstado({ de: null, informe: null, anterior: null, error: false });
      setVersion((v) => v + 1);
    },
  };
}
