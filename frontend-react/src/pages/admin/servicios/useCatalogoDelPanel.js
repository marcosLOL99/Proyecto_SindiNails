import { useCallback, useEffect, useRef, useState } from "react";

import {
  listarServiciosDelPanel,
  listarTiposDeServicio,
  ordenarCategorias,
  ordenarServiciosDe,
} from "@/services/servicios";

// La lista con el elemento de `indice` movido `paso` puestos (-1 sube, +1 baja).
const mover = (lista, indice, paso) => {
  const copia = [...lista];
  const [movido] = copia.splice(indice, 1);
  copia.splice(indice + paso, 0, movido);
  return copia;
};

const deLaCategoria = (categoriaId) => (servicio) => servicio.tipoServicio?.id === categoriaId;

// El catálogo del panel: las categorías en su orden y, en cada una, sus servicios (también los ocultos).
// Mover una categoría o un servicio cambia el orden en el momento y lo guarda después. Los guardados van de uno
// en uno, en el orden en que se hicieron: si dos llegaran al revés, se quedaría el penúltimo orden.
// Si un guardado falla, la promesa lo rechaza con el error del backend.
export function useCatalogoDelPanel() {
  const [catalogo, setCatalogo] = useState(null);
  const [error, setError] = useState(false);
  const [vez, setVez] = useState(0);
  // El último catálogo, también entre dos movimientos seguidos que llegan antes de pintarse.
  const actual = useRef(null);
  const cola = useRef(Promise.resolve());

  const poner = useCallback((nuevo) => {
    actual.current = nuevo;
    setCatalogo(nuevo);
  }, []);

  useEffect(() => {
    let vigente = true;
    setError(false);
    Promise.all([listarTiposDeServicio(), listarServiciosDelPanel()])
      .then(([categorias, servicios]) => vigente && poner({ categorias, servicios }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [vez, poner]);

  const recargar = useCallback(() => setVez((v) => v + 1), []);

  const enCola = (guardar) => {
    const hecho = cola.current.then(guardar);
    cola.current = hecho.catch(() => {});
    return hecho;
  };

  const moverCategoria = (id, paso) => {
    const { categorias, servicios } = actual.current;
    const nuevas = mover(categorias, categorias.findIndex((c) => c.id === id), paso);
    poner({ categorias: nuevas, servicios });
    return enCola(() => ordenarCategorias(nuevas.map((c) => c.id)));
  };

  const moverServicio = (servicio, paso) => {
    const { categorias, servicios } = actual.current;
    const categoriaId = servicio.tipoServicio.id;
    const suyos = servicios.filter(deLaCategoria(categoriaId));
    const nuevos = mover(suyos, suyos.findIndex((s) => s.id === servicio.id), paso);
    poner({ categorias, servicios: [...servicios.filter((s) => !deLaCategoria(categoriaId)(s)), ...nuevos] });
    return enCola(() => ordenarServiciosDe(categoriaId, nuevos.map((s) => s.id)));
  };

  const secciones = catalogo?.categorias.map((categoria) => ({
    categoria,
    servicios: catalogo.servicios.filter(deLaCategoria(categoria.id)),
  }));

  return { secciones, categorias: catalogo?.categorias, error, recargar, moverCategoria, moverServicio };
}
