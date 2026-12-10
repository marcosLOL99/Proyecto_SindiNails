import { addDays, format, parseISO } from "date-fns";

// Lo que necesita el resumen del panel (la portada), sin React.

const hora = (fecha) => format(fecha, "HH:mm");

// Quién falta un día ("yyyy-MM-dd") y por qué: primero los cierres del salón (quien: null) y después las ausencias,
// por la hora en que empiezan. Cada una, recortada a ese día: "todo el día", "de 10:00 a 14:00", "desde las 15:00"
// (sigue al día siguiente) o "hasta las 12:00" (empezó antes).
export function faltasDelDia(ausencias, cierres, trabajadoras, dia) {
  const inicioDelDia = parseISO(dia);
  const finDelDia = addDays(inicioDelDia, 1);
  const delDia = (periodos) =>
    periodos
      .filter((p) => parseISO(p.fechaHoraInicio) < finDelDia && parseISO(p.fechaHoraFin) > inicioDelDia)
      .sort((a, b) => a.fechaHoraInicio.localeCompare(b.fechaHoraInicio));
  const nombreDe = (id) => {
    const t = trabajadoras.find((x) => x.id === id);
    return t ? `${t.nombre} ${t.apellidos}` : "";
  };
  const cuando = (p) => {
    const empiezaAntes = parseISO(p.fechaHoraInicio) <= inicioDelDia;
    const acabaDespues = parseISO(p.fechaHoraFin) >= finDelDia;
    if (empiezaAntes && acabaDespues) return "todo el día";
    if (empiezaAntes) return `hasta las ${hora(parseISO(p.fechaHoraFin))}`;
    if (acabaDespues) return `desde las ${hora(parseISO(p.fechaHoraInicio))}`;
    return `de ${hora(parseISO(p.fechaHoraInicio))} a ${hora(parseISO(p.fechaHoraFin))}`;
  };

  return [
    ...delDia(cierres).map((p) => ({ quien: null, motivo: p.motivo, cuando: cuando(p) })),
    ...delDia(ausencias).map((p) => ({ quien: nombreDe(p.trabajadorId), motivo: p.motivo, cuando: cuando(p) })),
  ];
}
