import { useCallback, useEffect, useState } from "react";

import { listarServiciosDelPanel, listarTiposDeServicio } from "@/services/servicios";
import { listarTrabajadoras } from "@/services/trabajadoras";

// El equipo del panel y el catálogo con el que se eligen sus servicios: las categorías (en su orden) con sus
// servicios, también los ocultos (el salón puede seguir dándolos). Las categorías sin servicios no salen.
export function useEquipo() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    Promise.all([listarTrabajadoras(), listarTiposDeServicio(), listarServiciosDelPanel()])
      .then(([equipo, categorias, servicios]) => vigente && setDatos({ equipo, categorias, servicios }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [vez]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  const catalogo = datos?.categorias
    .map((categoria) => ({
      categoria,
      servicios: datos.servicios.filter((s) => s.tipoServicio?.id === categoria.id),
    }))
    .filter((seccion) => seccion.servicios.length > 0);

  return { equipo: datos?.equipo, servicios: datos?.servicios, catalogo, error, recargar };
}
