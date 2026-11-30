import { useCallback, useEffect, useState } from "react";

import { borrarServicio, listarServicios, listarTiposDeServicio } from "@/services/servicios";

// Los servicios del panel con sus filtros (nombre y tipo) y el borrado.
export function useGestionServicios() {
  const [servicios, setServicios] = useState([]);
  const [tiposServicio, setTiposServicio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [nombreFiltro, setNombreFiltro] = useState("");
  const [tipoServicioFiltro, setTipoServicioFiltro] = useState("");

  const recargar = useCallback(async () => {
    try {
      setLoading(true);
      const [listaDeServicios, tipos] = await Promise.all([listarServicios(), listarTiposDeServicio()]);
      setServicios(listaDeServicios);
      setTiposServicio(tipos);
      setError(null);
    } catch (err) {
      setError("No se pudieron cargar los servicios.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const limpiarFiltros = () => {
    setNombreFiltro("");
    setTipoServicioFiltro("");
  };

  // Borra el servicio y recarga la lista. Si el backend lo rechaza, lanza el error.
  const borrar = async (id) => {
    await borrarServicio(id);
    recargar();
  };

  const filteredServicios = servicios
    .filter((s) => !nombreFiltro || s.nombre.toLowerCase().includes(nombreFiltro.toLowerCase()))
    .filter((s) => !tipoServicioFiltro || s.tipoServicio.id === parseInt(tipoServicioFiltro));

  return {
    filteredServicios,
    tiposServicio,
    loading,
    error,
    nombreFiltro,
    setNombreFiltro,
    tipoServicioFiltro,
    setTipoServicioFiltro,
    limpiarFiltros,
    recargar,
    borrar,
  };
}
