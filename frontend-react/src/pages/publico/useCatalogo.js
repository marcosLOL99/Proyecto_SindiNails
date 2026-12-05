import { useEffect, useState } from "react";

import { listarServicios, listarTiposDeServicio } from "@/services/servicios";

// El catálogo completo: los servicios y los tipos con los que se agrupan.
export function useCatalogo() {
  const [servicios, setServicios] = useState([]);
  const [tiposServicios, setTiposServicios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const cargar = async () => {
      try {
        setLoading(true);
        const [listaDeServicios, tipos] = await Promise.all([
          listarServicios(),
          listarTiposDeServicio(),
        ]);
        setServicios(listaDeServicios);
        setTiposServicios(tipos);
        setError(null);
      } catch (err) {
        console.error("Hubo un error al obtener los datos:", err);
        setError("No se pudieron cargar los servicios. Por favor, inténtalo más tarde.");
      } finally {
        setLoading(false);
      }
    };

    cargar();
  }, []);

  // Una sección por tipo, con sus servicios en el orden en que llegan. Los tipos sin
  // servicios no salen: no hay nada que enseñar ni que reservar en ellos.
  const secciones = tiposServicios
    .map((tipo) => ({
      tipo,
      servicios: servicios.filter((s) => s.tipoServicio.id === tipo.id),
    }))
    .filter((seccion) => seccion.servicios.length > 0);

  return { secciones, loading, error };
}
