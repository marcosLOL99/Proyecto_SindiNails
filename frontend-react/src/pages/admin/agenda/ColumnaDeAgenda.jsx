import { aHora, bloquesDelDia, tramosLibres } from "@/lib/agenda";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { cn } from "@/lib/utils";

import { descripcionDeCita, horaDe, nombreCompleto } from "./textos";

// 15 minutos son 24 px: una cita de 45 minutos tiene sitio para tres líneas.
export const PX_POR_MINUTO = 24 / 15;

const RAYADO =
  "bg-[repeating-linear-gradient(135deg,hsl(var(--border))_0_1px,transparent_1px_8px)]";

const estiloDeCita = {
  PENDIENTE: "border-dashed",
  CONFIRMADA: "",
  COMPLETADA: "opacity-70",
  // Deja libre su hueco: va en la mitad derecha, por encima, y el hueco (o la cita que lo ocupe) asoma a la izquierda.
  NO_PRESENTADA: "left-1/2 z-20 border-destructive text-destructive line-through",
};

// Una columna de la agenda: un día de una trabajadora, con sus turnos (en blanco; fuera de turno, rayado),
// sus ausencias y los cierres del salón (rayados, con el motivo), sus citas y sus huecos libres.
// Citas y huecos van por orden de hora, también para el tabulador.
export default function ColumnaDeAgenda({ etiqueta, trabajadora, dia, franja, agenda, ahora, onHueco, onCita }) {
  const posicion = (inicio, fin) => {
    const desde = Math.max(inicio, franja.inicio);
    const hasta = Math.min(fin, franja.fin);
    return { top: (desde - franja.inicio) * PX_POR_MINUTO, height: Math.max(0, hasta - desde) * PX_POR_MINUTO };
  };
  const turnos = agenda.turnos.filter((t) => t.trabajadorId === trabajadora.id && t.fecha === dia);
  const bloqueos = [
    ...bloquesDelDia(agenda.ausencias.filter((a) => a.trabajadorId === trabajadora.id), dia),
    ...bloquesDelDia(agenda.cierres, dia),
  ];
  const elementos = [
    ...bloquesDelDia(agenda.citas.filter((c) => c.trabajador.id === trabajadora.id), dia).map((cita) => ({
      tipo: "cita",
      ...cita,
    })),
    ...tramosLibres(agenda, trabajadora.id, dia, ahora).map((tramo) => ({ tipo: "hueco", ...tramo })),
  ].sort((a, b) => a.inicio - b.inicio);

  // El color de la trabajadora: el punto junto al nombre de la columna y el borde de sus citas.
  const color = colorDe(trabajadora);
  const minutoDeAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const esHoy =
    dia === `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;

  const pulsarHueco = (evento, tramo) => {
    // Con el ratón, la hora de donde se pulsa (al cuarto de hora); con el teclado, el comienzo del hueco.
    let minuto = tramo.inicio;
    if (evento.detail > 0) {
      const caja = evento.currentTarget.getBoundingClientRect();
      const pulsado = tramo.inicio + Math.floor((evento.clientY - caja.top) / PX_POR_MINUTO / 15) * 15;
      minuto = Math.min(Math.max(pulsado, tramo.inicio), tramo.fin - 15);
    }
    onHueco({ trabajadora, dia, hora: aHora(minuto) });
  };

  return (
    <div role="group" aria-label={etiqueta} className="min-w-0">
      <p aria-hidden="true" className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background px-2 pb-2 text-sm font-semibold">
        <span className={cn("size-2.5 shrink-0 rounded-full", color.fondo)} />
        <span className="truncate">{etiqueta}</span>
      </p>
      <div
        className={cn("relative border-l border-border", RAYADO)}
        style={{ height: (franja.fin - franja.inicio) * PX_POR_MINUTO }}
      >
        {turnos.map((t) => {
          const [inicio, fin] = [t.horaInicio, t.horaFin].map((h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)));
          return <div key={t.id ?? t.horaInicio} className="absolute inset-x-0 bg-background" style={posicion(inicio, fin)} />;
        })}
        {bloqueos.map((b, i) => (
          <div
            key={`b${i}`}
            className={cn("absolute inset-x-0 overflow-hidden border-y border-border bg-muted/80 px-2 py-1 text-xs text-muted-foreground", RAYADO)}
            style={posicion(b.inicio, b.fin)}
          >
            <span className="sr-only">
              {b.tipo === "GLOBAL" ? "Salón cerrado" : "Ausencia"} de {aHora(b.inicio)} a {aHora(b.fin)}:{" "}
            </span>
            {b.motivo}
          </div>
        ))}
        {elementos.map((e) =>
          e.tipo === "cita" ? (
            <button
              key={`c${e.id}`}
              type="button"
              aria-label={descripcionDeCita(e)}
              onClick={() => onCita(e)}
              className={cn(
                "absolute inset-x-1 z-10 overflow-hidden rounded-md border border-l-4 border-border bg-secondary px-2 py-0.5 text-left text-xs leading-snug text-secondary-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                color.borde,
                estiloDeCita[e.estado],
              )}
              style={posicion(e.inicio, e.fin)}
            >
              {e.fin - e.inicio < 30 ? (
                // Menos de media hora: no caben tres líneas, va todo en una.
                <span className="block truncate">
                  <span className="font-semibold tabular-nums">
                    {horaDe(e.fechaHoraInicio)} a {horaDe(e.fechaHoraFin)}
                  </span>{" "}
                  {nombreCompleto(e.cliente)}
                </span>
              ) : (
                <>
                  <span className="block font-semibold tabular-nums">
                    {horaDe(e.fechaHoraInicio)} a {horaDe(e.fechaHoraFin)}
                    {e.estado === "COMPLETADA" && <span aria-hidden="true"> ✓</span>}
                  </span>{" "}
                  {/* Los espacios separan las líneas en el texto (para el control por voz), no se ven. */}
                  <span className="block truncate">{nombreCompleto(e.cliente)}</span>{" "}
                  <span className="block truncate text-muted-foreground">{e.servicio.nombre}</span>
                </>
              )}
            </button>
          ) : (
            <button
              key={`h${e.inicio}`}
              type="button"
              aria-label={`Hueco libre de ${aHora(e.inicio)} a ${aHora(e.fin)} con ${trabajadora.nombre}`}
              onClick={(evento) => pulsarHueco(evento, e)}
              className="group absolute inset-x-1 rounded-md text-left text-xs text-primary transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={posicion(e.inicio, e.fin)}
            >
              <span aria-hidden="true" className="hidden px-2 py-1 font-semibold group-hover:block group-focus-visible:block">
                + {aHora(e.inicio)}
              </span>
            </button>
          ),
        )}
        {esHoy && minutoDeAhora >= franja.inicio && minutoDeAhora <= franja.fin && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-destello"
            style={{ top: (minutoDeAhora - franja.inicio) * PX_POR_MINUTO }}
          >
            <span className="absolute -left-1.5 -top-3 text-base leading-none text-destello">✦</span>
          </div>
        )}
      </div>
    </div>
  );
}
