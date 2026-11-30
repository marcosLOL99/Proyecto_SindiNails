import { useEffect, useState } from "react";
import { format } from "date-fns";

import { huecosLibres } from "@/services/citas";
import { listarClientas } from "@/services/clientas";
import { listarServicios } from "@/services/servicios";
import { listarTrabajadoras } from "@/services/trabajadoras";

// Lo que se puede elegir al crear o mover una cita desde el panel: clientas, servicios,
// trabajadoras y las horas libres del día para ese servicio y esa trabajadora.
export function useOpcionesDeCita({ idServicio, idTrabajador, fecha }) {
  const [clientes, setClientes] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [trabajadores, setTrabajadores] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [loadingHorarios, setLoadingHorarios] = useState(false);

  useEffect(() => {
    const cargar = async () => {
      const [clientas, listaDeServicios, trabajadoras] = await Promise.all([
        listarClientas(),
        listarServicios(),
        listarTrabajadoras(),
      ]);
      setClientes(clientas);
      setServicios(listaDeServicios);
      setTrabajadores(trabajadoras);
    };
    cargar();
  }, []);

  useEffect(() => {
    if (!(idServicio && idTrabajador && fecha)) {
      return;
    }
    const cargarHorarios = async () => {
      setLoadingHorarios(true);
      try {
        setHorarios(
          await huecosLibres({
            servicioId: idServicio,
            trabajadorId: idTrabajador,
            fecha: format(fecha, "yyyy-MM-dd"),
          }),
        );
      } catch (error) {
        console.error("Error fetching horarios", error);
        setHorarios([]);
      } finally {
        setLoadingHorarios(false);
      }
    };
    cargarHorarios();
  }, [idServicio, idTrabajador, fecha]);

  return { clientes, servicios, trabajadores, horarios, loadingHorarios };
}
