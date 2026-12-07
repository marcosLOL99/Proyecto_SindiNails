import { useEffect, useState } from "react";

import { horasParaMover, huecosLibres } from "@/services/citas";
import { listarClientas } from "@/services/clientas";
import { listarServicios } from "@/services/servicios";

// Siempre la misma lista vacía: una nueva en cada render volvería a disparar a quien depende de las horas.
const SIN_HORAS = [];

// Lo que se elige al crear o mover una cita: clientas (solo al crear), servicios y las horas libres
// del día para ese servicio y esa trabajadora. Las horas de una elección anterior se olvidan.
// Al mover una cita (`citaQueSeMueve`), sus propias horas cuentan como libres.
export function useOpcionesDeLaCita({ conClientas, citaQueSeMueve, idServicio, idTrabajador, dia }) {
  const [clientas, setClientas] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [errorAlCargar, setErrorAlCargar] = useState(false);
  const [horas, setHoras] = useState({ clave: null, lista: [] });

  useEffect(() => {
    let vigente = true;
    Promise.all([conClientas ? listarClientas() : [], listarServicios()])
      .then(([listaDeClientas, listaDeServicios]) => {
        if (vigente) {
          setClientas(listaDeClientas);
          setServicios(listaDeServicios);
        }
      })
      .catch(() => vigente && setErrorAlCargar(true));
    return () => {
      vigente = false;
    };
  }, [conClientas]);

  const clave = idServicio && idTrabajador && dia ? `${idServicio}/${idTrabajador}/${dia}` : null;
  useEffect(() => {
    if (!clave) {
      return;
    }
    let vigente = true;
    const peticion = { servicioId: idServicio, trabajadorId: idTrabajador, fecha: dia };
    (citaQueSeMueve ? horasParaMover({ citaId: citaQueSeMueve, ...peticion }) : huecosLibres(peticion))
      .then((lista) => vigente && setHoras({ clave, lista }))
      .catch(() => vigente && setHoras({ clave, lista: [] }));
    return () => {
      vigente = false;
    };
  }, [clave, citaQueSeMueve, idServicio, idTrabajador, dia]);

  const horasListas = clave !== null && horas.clave === clave;
  return {
    clientas,
    setClientas,
    servicios,
    errorAlCargar,
    horas: horasListas ? horas.lista : SIN_HORAS,
    cargandoHoras: clave !== null && !horasListas,
  };
}
