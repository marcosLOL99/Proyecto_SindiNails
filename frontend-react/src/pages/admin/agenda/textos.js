// Textos de la agenda: fechas en español y la descripción de cada cita.
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "Lunes, 14 de enero"
export const diaLargo = (dia) => conMayuscula(format(parseISO(dia), "EEEE, d 'de' MMMM", { locale: es }));

// "Lunes 14"
export const diaCorto = (dia) => conMayuscula(format(parseISO(dia), "EEEE d", { locale: es }));

export const horaDe = (fechaHora) => fechaHora.slice(11, 16);

export const nombreCompleto = (persona) => [persona.nombre, persona.apellidos].filter(Boolean).join(" ");

export const estadoDe = (cita) =>
  ({
    PENDIENTE: "Pendiente",
    CONFIRMADA: "Confirmada",
    COMPLETADA: cita.cobro ? "Cobrada" : "Completada",
    NO_PRESENTADA: "No vino",
    CANCELADA: "Cancelada",
  })[cita.estado];

// "10:00 a 10:45, Laura Pérez, Semipermanente, Confirmada": el nombre de su botón en la agenda.
export const descripcionDeCita = (cita) =>
  `${horaDe(cita.fechaHoraInicio)} a ${horaDe(cita.fechaHoraFin)}, ${nombreCompleto(cita.cliente)}, ` +
  `${cita.servicio.nombre}, ${estadoDe(cita)}`;

// Los métodos de pago, en el orden en que se ofrecen, y cómo se dice que se pagó con cada uno.
export const METODOS_DE_PAGO = [
  { valor: "EFECTIVO", nombre: "Efectivo", como: "en efectivo" },
  { valor: "TARJETA", nombre: "Tarjeta", como: "con tarjeta" },
  { valor: "BIZUM", nombre: "Bizum", como: "con Bizum" },
];

// "con tarjeta", "en efectivo"…
export const comoSePago = (metodoPago) => METODOS_DE_PAGO.find((m) => m.valor === metodoPago)?.como ?? "";
