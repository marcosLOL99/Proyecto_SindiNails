import { useEffect, useState } from "react";
import { format } from "date-fns";

import { listarClientas } from "@/services/clientas";
import { citasDeLaSemana, listarCitas } from "@/services/citas";
import { listarTrabajadoras } from "@/services/trabajadoras";

const PROXIMAS_CITAS_A_MOSTRAR = 5;

const SIN_DATOS = { totalClientes: 0, totalTrabajadores: 0, citasHoy: 0, proximasCitas: [], chartData: [] };

const horaDe = (fechaHora) =>
  new Date(fechaHora).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

// Los números del resumen del panel: clientas, trabajadoras activas, citas de hoy, las
// próximas de hoy y las citas de la última semana. Si algo falla, todo a cero.
export function useResumenDelPanel() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cargar = async () => {
      try {
        setLoading(true);
        const [clientas, trabajadoras, citas, semana] = await Promise.all([
          listarClientas(),
          listarTrabajadoras(),
          listarCitas(),
          citasDeLaSemana(),
        ]);

        const ahora = new Date();
        // Hoy en hora local (toISOString() daría la fecha en UTC: a las 00:30 todavía sería ayer).
        const hoy = format(ahora, "yyyy-MM-dd");
        const citasHoy = citas
          .filter((c) => c && c.fechaHoraInicio && c.fechaHoraInicio.startsWith(hoy))
          .sort((a, b) => new Date(a.fechaHoraInicio) - new Date(b.fechaHoraInicio));
        const proximasCitasHoy = citasHoy.filter((c) => new Date(c.fechaHoraInicio) > ahora);

        setStats({
          totalClientes: clientas.length,
          totalTrabajadores: trabajadoras.filter((t) => t.activo).length,
          citasHoy: citasHoy.length,
          proximasCitas: proximasCitasHoy
            .slice(0, PROXIMAS_CITAS_A_MOSTRAR)
            .map((c) => ({ ...c, horaFormateada: horaDe(c.fechaHoraInicio) })),
          chartData: semana,
        });
      } catch (error) {
        console.error("Error al cargar los datos del dashboard:", error);
        setStats(SIN_DATOS);
      } finally {
        setLoading(false);
      }
    };

    cargar();
  }, []);

  return { stats, loading };
}
