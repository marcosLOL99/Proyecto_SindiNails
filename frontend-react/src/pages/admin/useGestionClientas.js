import { useCallback, useEffect, useState } from "react";

import { borrarClienta, listarClientas } from "@/services/clientas";

const coincide = (clienta, texto) =>
  clienta.nombre.toLowerCase().includes(texto) ||
  clienta.apellidos.toLowerCase().includes(texto) ||
  clienta.email.toLowerCase().includes(texto);

// Las clientas del panel, por orden alfabético de nombre, con su filtro (nombre, apellidos
// o email) y el borrado.
export function useGestionClientas() {
  const [clientes, setClientes] = useState([]);
  const [filtro, setFiltro] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const recargar = useCallback(async () => {
    try {
      setLoading(true);
      const clientas = await listarClientas();
      setClientes(clientas.sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setError(null);
    } catch (err) {
      setError("No se pudieron cargar los clientes.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  // Borra la clienta y recarga la lista. Si el backend lo rechaza, lanza el error.
  const borrar = async (id) => {
    await borrarClienta(id);
    recargar();
  };

  const filteredClientes = filtro
    ? clientes.filter((clienta) => coincide(clienta, filtro.toLowerCase()))
    : clientes;

  return { filteredClientes, filtro, setFiltro, loading, error, recargar, borrar };
}
