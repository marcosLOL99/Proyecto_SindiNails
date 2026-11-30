import { useCallback, useEffect, useRef, useState } from "react";

import { borrarAusencia, listarAusenciasDe, listarFestivos } from "@/services/ausencias";
import { desactivarTrabajadora, listarTrabajadoras } from "@/services/trabajadoras";

const coincide = (trabajadora, texto) =>
  trabajadora.nombre.toLowerCase().includes(texto) ||
  trabajadora.apellidos.toLowerCase().includes(texto);

// Las trabajadoras del panel (con su filtro por nombre o apellidos), los festivos de todo el
// salón y las ausencias de la trabajadora elegida.
export function useGestionTrabajadoras() {
  const [trabajadores, setTrabajadores] = useState([]);
  const [festivosGlobales, setFestivosGlobales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [nombreFiltro, setNombreFiltro] = useState("");

  const [seleccionada, setSeleccionada] = useState(null);
  const [ausencias, setAusencias] = useState([]);
  // Cuenta las consultas de ausencias: solo vale la respuesta de la última.
  const ultimaConsulta = useRef(0);

  const recargar = useCallback(async () => {
    try {
      setLoading(true);
      const [trabajadoras, festivos] = await Promise.all([listarTrabajadoras(), listarFestivos()]);
      setTrabajadores(trabajadoras);
      setFestivosGlobales(festivos);
      setError(null);
    } catch (err) {
      setError("No se pudieron cargar los trabajadores.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  // Elige la trabajadora y carga sus ausencias; nunca se quedan las de otra. Si no se pueden
  // cargar, no queda ninguna elegida y lanza el error.
  const verAusencias = async (trabajadora) => {
    const consulta = ++ultimaConsulta.current;
    setSeleccionada(trabajadora);
    setAusencias([]);
    try {
      const deLaTrabajadora = await listarAusenciasDe(trabajadora.id);
      if (consulta === ultimaConsulta.current) {
        setAusencias(deLaTrabajadora);
      }
    } catch (err) {
      if (consulta === ultimaConsulta.current) {
        setSeleccionada(null);
        throw err;
      }
    }
  };

  const cerrarAusencias = () => {
    ultimaConsulta.current++;
    setSeleccionada(null);
    setAusencias([]);
  };

  const recargarFestivos = async () => {
    setFestivosGlobales(await listarFestivos());
  };

  // La deja inactiva y recarga la lista. Si el backend lo rechaza, lanza el error.
  const desactivar = async (id) => {
    await desactivarTrabajadora(id);
    recargar();
  };

  // Borra una ausencia o un festivo y recarga. Si el backend lo rechaza, lanza el error.
  const borrarPeriodo = async (id) => {
    await borrarAusencia(id);
    recargar();
  };

  const filteredTrabajadores = nombreFiltro
    ? trabajadores.filter((t) => coincide(t, nombreFiltro.toLowerCase()))
    : trabajadores;

  return {
    filteredTrabajadores,
    festivosGlobales,
    loading,
    error,
    nombreFiltro,
    setNombreFiltro,
    recargar,
    recargarFestivos,
    seleccionada,
    ausencias,
    verAusencias,
    cerrarAusencias,
    desactivar,
    borrarPeriodo,
  };
}
