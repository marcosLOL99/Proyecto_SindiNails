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

  // Los servicios de un tipo, en el orden en que llegan.
  const serviciosDelTipo = (tipoId) => servicios.filter((s) => s.tipoServicio.id === tipoId);

  return { tiposServicios, serviciosDelTipo, loading, error };
}
