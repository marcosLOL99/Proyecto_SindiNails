import { useEffect, useState } from "react";

import { horasParaMover, huecosLibres } from "@/services/citas";
import { listarClientas } from "@/services/clientas";
import { listarServiciosDelPanel } from "@/services/servicios";

// Siempre la misma lista vacía: una nueva en cada render volvería a disparar a quien depende de las horas.
const SIN_HORAS = [];

// Lo que se elige al crear o mover una cita: clientas (solo al crear), servicios (también los ocultos a las
// clientas: el salón sí los da) y las horas libres
// del día para ese servicio y esa trabajadora. Las horas de una elección anterior se olvidan. Si las horas no
// cargan, `errorEnHoras` lo dice (no es lo mismo que un día sin huecos) y `reintentarHoras` las vuelve a pedir.
// Al mover una cita (`citaQueSeMueve`), sus propias horas cuentan como libres.
export function useOpcionesDeLaCita({ conClientas, citaQueSeMueve, idServicio, idTrabajador, dia }) {
  const [clientas, setClientas] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [errorAlCargar, setErrorAlCargar] = useState(false);
  const [horas, setHoras] = useState({ clave: null, lista: [], error: false });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    Promise.all([conClientas ? listarClientas() : [], listarServiciosDelPanel()])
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
      .then((lista) => vigente && setHoras({ clave, lista, error: false }))
      .catch(() => vigente && setHoras({ clave, lista: [], error: true }));
    return () => {
      vigente = false;
    };
  }, [clave, citaQueSeMueve, idServicio, idTrabajador, dia, intento]);

  const horasListas = clave !== null && horas.clave === clave;
  return {
    clientas,
    setClientas,
    servicios,
    errorAlCargar,
    horas: horasListas ? horas.lista : SIN_HORAS,
    cargandoHoras: clave !== null && !horasListas,
    errorEnHoras: horasListas && horas.error,
    reintentarHoras: () => {
      setHoras({ clave: null, lista: [], error: false });
      setIntento((n) => n + 1);
    },
  };
}
