import { addDays, format, isSameDay, parseISO } from "date-fns";
import { es } from "date-fns/locale";

// Cómo se dice el periodo de una ausencia o un cierre, sin React. Los días enteros van de 00:00 a 00:00:
// "25 dic, todo el día", "Del 3 al 7 feb"; con horas, "3 feb, de 10:00 a 14:00" o
// "Del 3 feb a las 10:00 al 5 feb a las 14:00". El año solo sale si no es el de hoy.
export function describirPeriodo(inicioIso, finIso, hoy = new Date()) {
  const inicio = parseISO(inicioIso);
  const fin = parseISO(finIso);
  const dia = (fecha) =>
    format(fecha, fecha.getFullYear() === hoy.getFullYear() ? "d MMM" : "d MMM yyyy", { locale: es });
  const hora = (fecha) => format(fecha, "HH:mm");

  const diasEnteros = hora(inicio) === "00:00" && hora(fin) === "00:00" && fin > inicio;
  if (diasEnteros) {
    const ultimo = addDays(fin, -1);
    if (isSameDay(inicio, ultimo)) return `${dia(inicio)}, todo el día`;
    const mismoMes = inicio.getMonth() === ultimo.getMonth() && inicio.getFullYear() === ultimo.getFullYear();
    const primero = mismoMes ? format(inicio, "d") : dia(inicio);
    return `Del ${primero} al ${dia(ultimo)}`;
  }
  if (isSameDay(inicio, fin)) return `${dia(inicio)}, de ${hora(inicio)} a ${hora(fin)}`;
  return `Del ${dia(inicio)} a las ${hora(inicio)} al ${dia(fin)} a las ${hora(fin)}`;
}
