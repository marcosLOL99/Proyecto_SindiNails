// Cálculos de la agenda del panel, en minutos desde las 00:00 del día que se pinta.
// Los días van como "yyyy-MM-dd" y las fechas con hora como "yyyy-MM-ddTHH:mm:ss" (hora del salón).
import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

const MINUTOS_DEL_DIA = 24 * 60;
// Por debajo de esto no cabe ningún servicio: no se ofrece como hueco.
const HUECO_MINIMO = 15;

export const aMinutos = (hora) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

export const aHora = (minutos) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

// El minuto del reloj respecto a las 00:00 del día (negativo si es de antes, más de 1440 si es de después). Va por
// la hora del reloj, como los turnos, y no por el tiempo transcurrido: los días del cambio de hora duran 23 o 25 h.
const minutoDelDia = (fechaHora, dia) =>
  differenceInCalendarDays(parseISO(fechaHora.slice(0, 10)), parseISO(dia)) * MINUTOS_DEL_DIA +
  aMinutos(fechaHora.slice(11, 16));

// Si el texto es un día que existe, escrito "yyyy-MM-dd" (como llega en la dirección: "2030-02-31" no vale).
export const esDia = (texto) => /^\d{4}-\d{2}-\d{2}$/.test(texto ?? "") && isValid(parseISO(texto));

// Los periodos (citas, ausencias, cierres) que tocan el día, recortados a él y con su `inicio` y `fin`.
export function bloquesDelDia(periodos, dia) {
  return periodos
    .map((p) => ({
      ...p,
      inicio: Math.max(0, minutoDelDia(p.fechaHoraInicio, dia)),
      fin: Math.min(MINUTOS_DEL_DIA, minutoDelDia(p.fechaHoraFin, dia)),
    }))
    .filter((b) => b.fin > b.inicio);
}

// Lo libre de los turnos de una trabajadora en un día: sin sus citas, sus ausencias ni los cierres del salón,
// y nunca antes de ahora (hoy empieza en el siguiente cuarto de hora). Una cita «No vino» deja libre su hueco.
// A una trabajadora inactiva no se le puede dar cita: no tiene huecos.
export function tramosLibres({ trabajadoras, turnos, ausencias, cierres, citas }, trabajadoraId, dia, ahora) {
  const hoy = format(ahora, "yyyy-MM-dd");
  const inactiva = trabajadoras?.find((t) => t.id === trabajadoraId)?.activo === false;
  if (dia < hoy || inactiva) {
    return [];
  }
  const desde = dia === hoy ? Math.ceil((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15 : 0;
  const ocupados = [
    ...bloquesDelDia(ausencias.filter((a) => a.trabajadorId === trabajadoraId), dia),
    ...bloquesDelDia(cierres, dia),
    ...bloquesDelDia(citas.filter((c) => c.trabajador.id === trabajadoraId && c.estado !== "NO_PRESENTADA"), dia),
  ];

  let libres = turnos
    .filter((t) => t.trabajadorId === trabajadoraId && t.fecha === dia)
    .map((t) => ({ inicio: Math.max(desde, aMinutos(t.horaInicio)), fin: aMinutos(t.horaFin) }));
  for (const o of ocupados) {
    libres = libres.flatMap((l) => [
      { inicio: l.inicio, fin: Math.min(l.fin, o.inicio) },
      { inicio: Math.max(l.inicio, o.fin), fin: l.fin },
    ]);
  }
  return libres.filter((l) => l.fin - l.inicio >= HUECO_MINIMO).sort((a, b) => a.inicio - b.inicio);
}

// Las horas que se pintan un día: de la hora en punto del primer turno (o cita) a la del final del último.
// Sin turnos ni citas, de 9:00 a 21:00.
export function franjaDelDia(turnos, citas, dia) {
  const tramos = [
    ...turnos.map((t) => ({ inicio: aMinutos(t.horaInicio), fin: aMinutos(t.horaFin) })),
    ...(dia ? bloquesDelDia(citas, dia) : []),
  ];
  if (tramos.length === 0) {
    return { inicio: 9 * 60, fin: 21 * 60 };
  }
  return {
    inicio: Math.floor(Math.min(...tramos.map((t) => t.inicio)) / 60) * 60,
    fin: Math.min(MINUTOS_DEL_DIA, Math.ceil(Math.max(...tramos.map((t) => t.fin)) / 60) * 60),
  };
}
