import { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";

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
    let vigente = true;
    const cargar = async () => {
      try {
        const [clientas, listaDeServicios, trabajadoras] = await Promise.all([
          listarClientas(),
          listarServicios(),
          listarTrabajadoras(),
        ]);
        if (vigente) {
          setClientes(clientas);
          setServicios(listaDeServicios);
          setTrabajadores(trabajadoras);
        }
      } catch {
        if (vigente) {
          toast.error("No se pudieron cargar las clientas, los servicios o las trabajadoras.");
        }
      }
    };
    cargar();
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!(idServicio && idTrabajador && fecha)) {
      return;
    }
    // Si la respuesta de una elección anterior llega tarde, se descarta.
    let vigente = true;
    const cargarHorarios = async () => {
      setLoadingHorarios(true);
      try {
        const huecos = await huecosLibres({
          servicioId: idServicio,
          trabajadorId: idTrabajador,
          fecha: format(fecha, "yyyy-MM-dd"),
        });
        if (vigente) {
          setHorarios(huecos);
        }
      } catch (error) {
        console.error("Error fetching horarios", error);
        if (vigente) {
          setHorarios([]);
        }
      } finally {
        if (vigente) {
          setLoadingHorarios(false);
        }
      }
    };
    cargarHorarios();
    return () => {
      vigente = false;
    };
  }, [idServicio, idTrabajador, fecha]);

  return { clientes, servicios, trabajadores, horarios, loadingHorarios };
}
