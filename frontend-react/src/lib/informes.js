import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isAfter,
  isBefore,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { es } from "date-fns/locale";

import { esDia } from "./agenda";

// Los periodos de los informes del panel, sin React. Un periodo es una semana (de lunes a domingo), un mes o un
// año: { tipo, desde, hasta, agrupar }, con las fechas como "yyyy-MM-dd". Lo cobrado sale día a día en la semana y
// el mes, y mes a mes en el año.

export const TIPOS_DE_PERIODO = [
  { valor: "semana", nombre: "Semana" },
  { valor: "mes", nombre: "Mes" },
  { valor: "año", nombre: "Año" },
];

const aDia = (fecha) => format(fecha, "yyyy-MM-dd");
const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const LIMITES = {
  semana: [(f) => startOfWeek(f, { weekStartsOn: 1 }), (f) => endOfWeek(f, { weekStartsOn: 1 }), addWeeks],
  mes: [startOfMonth, endOfMonth, addMonths],
  año: [startOfYear, endOfYear, addYears],
};

// El periodo de ese tipo que contiene el día.
function periodo(tipo, dia) {
  const [inicio, fin] = LIMITES[tipo];
  return { tipo, desde: aDia(inicio(dia)), hasta: aDia(fin(dia)), agrupar: tipo === "año" ? "MES" : "DIA" };
}

// ?periodo=semana|mes|año&desde=yyyy-MM-dd (cualquier día del periodo). Sin ellos, o si no valen, el mes de hoy.
export function periodoDeLaDireccion(params, hoy = new Date()) {
  const tipo = LIMITES[params.get("periodo")] ? params.get("periodo") : "mes";
  const desde = params.get("desde");
  return periodo(tipo, esDia(desde) ? parseISO(desde) : hoy);
}

// El periodo que está `pasos` semanas, meses o años más allá (o más acá, si son negativos).
export function moverPeriodo({ tipo, desde }, pasos) {
  return periodo(tipo, LIMITES[tipo][2](parseISO(desde), pasos));
}

// "7–13 dic 2026", "29 mar – 4 abr 2027", "28 dic 2026 – 3 ene 2027", "Diciembre 2026" o "2026".
export function tituloDelPeriodo({ tipo, desde, hasta }) {
  const inicio = parseISO(desde);
  const fin = parseISO(hasta);
  if (tipo === "año") return format(inicio, "yyyy");
  if (tipo === "mes") return conMayuscula(format(inicio, "LLLL yyyy", { locale: es }));
  const mismoAño = inicio.getFullYear() === fin.getFullYear();
  if (mismoAño && inicio.getMonth() === fin.getMonth()) {
    return `${format(inicio, "d")}–${format(fin, "d MMM yyyy", { locale: es })}`;
  }
  return `${format(inicio, mismoAño ? "d MMM" : "d MMM yyyy", { locale: es })} – ${format(fin, "d MMM yyyy", { locale: es })}`;
}

// Con qué se compara: el periodo anterior entero o, si el periodo está en curso, los mismos días del anterior hasta
// el equivalente de hoy (así diciembre a día 10 se compara con el 1–10 de noviembre).
export function comparacionDe(actual, hoy = new Date()) {
  const anterior = moverPeriodo(actual, -1);
  const dia = startOfDay(hoy);
  const enCurso = !isBefore(dia, parseISO(actual.desde)) && !isAfter(dia, parseISO(actual.hasta));
  if (!enCurso) return { desde: anterior.desde, hasta: anterior.hasta, agrupar: anterior.agrupar, aEstasAlturas: false };
  const mismoDia = addDays(parseISO(anterior.desde), differenceInCalendarDays(dia, parseISO(actual.desde)));
  const hasta = isAfter(mismoDia, parseISO(anterior.hasta)) ? anterior.hasta : aDia(mismoDia);
  return { desde: anterior.desde, hasta, agrupar: anterior.agrupar, aEstasAlturas: true };
}

// El cambio en tanto por ciento, redondeado; null si antes no había nada con qué comparar.
export function variacion(actual, anterior) {
  if (!anterior) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

const DEL_ANTERIOR = { semana: "a la semana anterior", mes: "al mes anterior", año: "al año anterior" };
const IGUAL_QUE = { semana: "la semana anterior", mes: "el mes anterior", año: "el año anterior" };

// "+12 % respecto al mes anterior", "−5 % respecto a la semana anterior a estas alturas", "Igual que el año anterior".
export function textoDeVariacion(cambio, tipo, aEstasAlturas) {
  if (cambio === null) return null;
  const alturas = aEstasAlturas ? " a estas alturas" : "";
  if (cambio === 0) return `Igual que ${IGUAL_QUE[tipo]}${alturas}`;
  const signo = cambio > 0 ? "+" : "−";
  return `${signo}${Math.abs(cambio)}\u00a0% respecto ${DEL_ANTERIOR[tipo]}${alturas}`;
}

// Cómo se llama cada barra de lo cobrado: corta debajo de la barra ("lun 14", "14", "mar") y larga para el lector
// de pantalla ("lunes 14 de diciembre", "marzo de 2026").
export function etiquetaDelTramo(fecha, tipo) {
  const dia = parseISO(fecha);
  if (tipo === "año") {
    return { corta: format(dia, "MMM", { locale: es }), larga: format(dia, "LLLL 'de' yyyy", { locale: es }) };
  }
  return {
    corta: format(dia, tipo === "semana" ? "EEE d" : "d", { locale: es }),
    larga: format(dia, "EEEE d 'de' MMMM", { locale: es }),
  };
}

// Minutos en horas: "112 h", "1 h 30 min", "45 min".
export function formatearHoras(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0 && resto > 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}
