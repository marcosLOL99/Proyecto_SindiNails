import { z } from "zod";

// El horario habitual y los días de cada trabajadora (Fase 9), sin React. Las horas van como "HH:mm" en el
// formulario; la API las devuelve como "HH:mm:ss" y acepta "HH:mm".

export const DIAS_DE_LA_SEMANA = [
  { clave: "MONDAY", nombre: "Lunes" },
  { clave: "TUESDAY", nombre: "Martes" },
  { clave: "WEDNESDAY", nombre: "Miércoles" },
  { clave: "THURSDAY", nombre: "Jueves" },
  { clave: "FRIDAY", nombre: "Viernes" },
  { clave: "SATURDAY", nombre: "Sábado" },
  { clave: "SUNDAY", nombre: "Domingo" },
];

const hora = (h) => h.slice(0, 5);

// "10:00–14:00 · 16:00–20:00", o "Libre".
export function describirTramos(tramos) {
  if (tramos.length === 0) return "Libre";
  return tramos.map((t) => `${hora(t.horaInicio)}–${hora(t.horaFin)}`).join(" · ");
}

// Los tramos del horario de cada día de la semana, de lunes a domingo.
export const tramosPorDia = (horario) =>
  DIAS_DE_LA_SEMANA.map((d) => horario.tramos.filter((t) => t.dia === d.clave));

export const aTramosDelFormulario = (tramos) => tramos.map((t) => ({ inicio: hora(t.horaInicio), fin: hora(t.horaFin) }));

export const aTramosDeLaApi = (tramos) => tramos.map((t) => ({ horaInicio: t.inicio, horaFin: t.fin }));

// Del formulario ({ dias: [{ tramos }] × 7, de lunes a domingo }) al horario de la API.
export const aHorarioDeLaApi = ({ dias }) => ({
  tramos: dias.flatMap((d, i) => aTramosDeLaApi(d.tramos).map((t) => ({ dia: DIAS_DE_LA_SEMANA[i].clave, ...t }))),
});

// El tramo que se añade: empieza donde acaba el anterior (o a las 10:00, si no hay o si acaba a las 23:59 y ya no cabe
// nada después) y dura 4 horas, sin pasar de las 23:59.
export function tramoSiguiente(tramos) {
  const finAnterior = tramos.length > 0 ? tramos[tramos.length - 1].fin : "";
  const inicio = finAnterior && finAnterior !== "23:59" ? finAnterior : "10:00";
  const [h, m] = inicio.split(":").map(Number);
  const fin = h + 4 > 23 ? "23:59" : `${String(h + 4).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return { inicio, fin };
}

// Los tramos de un día: con sus dos horas, que acaben después de empezar y sin pisarse (seguidos, sí).
export const esquemaDeTramos = z
  .array(
    z.object({
      inicio: z.string().min(1, "Pon la hora de inicio."),
      fin: z.string().min(1, "Pon la hora de fin."),
    }),
  )
  .superRefine((tramos, ctx) => {
    tramos.forEach((t, i) => {
      if (t.inicio && t.fin && t.fin <= t.inicio) {
        ctx.addIssue({ code: "custom", path: [i, "fin"], message: "Tiene que acabar después de empezar." });
      }
    });
    const ordenados = tramos
      .map((t, i) => ({ ...t, i }))
      .filter((t) => t.inicio && t.fin && t.fin > t.inicio)
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
    for (let k = 1; k < ordenados.length; k++) {
      if (ordenados[k].inicio < ordenados[k - 1].fin) {
        ctx.addIssue({ code: "custom", path: [ordenados[k].i, "inicio"], message: "Se solapa con otro tramo del día." });
      }
    }
  });
