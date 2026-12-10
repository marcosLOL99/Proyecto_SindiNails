import { useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { addDays, endOfWeek, format, isSameMonth, parseISO, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { aHora, esDia, franjaDelDia } from "@/lib/agenda";

import NavegacionDeDias from "../NavegacionDeDias";

import ColumnaDeAgenda, { PX_POR_MINUTO } from "./ColumnaDeAgenda";
import DetalleDeCita from "./DetalleDeCita";
import FormularioDeCita from "./FormularioDeCita";
import { descripcionDeCita, diaCorto, diaLargo, horaDe, nombreCompleto } from "./textos";
import { useAgenda } from "./useAgenda";
import { useAhora } from "./useAhora";
import { usePantallaAncha } from "./usePantallaAncha";

const aDia = (fecha) => format(fecha, "yyyy-MM-dd");

// "Semana del 14 al 20 de enero" o "Semana del 28 de enero al 3 de febrero".
const tituloDeSemana = (lunes, domingo) =>
  isSameMonth(lunes, domingo)
    ? `Semana del ${format(lunes, "d")} al ${format(domingo, "d 'de' MMMM", { locale: es })}`
    : `Semana del ${format(lunes, "d 'de' MMMM", { locale: es })} al ${format(domingo, "d 'de' MMMM", { locale: es })}`;

function Botonera({ opciones, elegida, onElegir, etiqueta }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <Button
          key={o.valor}
          type="button"
          size="sm"
          variant={o.valor === elegida ? "default" : "outline"}
          aria-pressed={o.valor === elegida}
          onClick={() => onElegir(o.valor)}
        >
          {o.texto}
        </Button>
      ))}
    </div>
  );
}

function ColumnaDeHoras({ franja }) {
  const horas = [];
  for (let m = franja.inicio; m < franja.fin; m += 60) {
    horas.push(m);
  }
  return (
    <div aria-hidden="true" className="pt-7">
      <div className="relative" style={{ height: (franja.fin - franja.inicio) * PX_POR_MINUTO }}>
        {horas.map((m) => (
          <span
            key={m}
            className="absolute right-2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground first:translate-y-0"
            style={{ top: (m - franja.inicio) * PX_POR_MINUTO }}
          >
            {aHora(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

// La semana en el móvil: las citas de cada día de una trabajadora, en lista.
function SemanaEnLista({ dias, agenda, trabajadora, onCita }) {
  return (
    <div className="grid gap-6">
      {dias.map((dia) => {
        const citas = agenda.citas.filter(
          (c) => c.trabajador.id === trabajadora.id && c.fechaHoraInicio.startsWith(dia),
        );
        return (
          <section key={dia} aria-labelledby={`dia-${dia}`} className="grid gap-2">
            <h2 id={`dia-${dia}`} className="border-b border-border pb-1 font-semibold">
              {diaCorto(dia)}
            </h2>
            {citas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin citas</p>
            ) : (
              <ul className="grid gap-2">
                {citas.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-label={descripcionDeCita(c)}
                      onClick={() => onCita(c)}
                      className="grid w-full rounded-md border-l-4 border-trazo bg-secondary px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="font-semibold tabular-nums">
                        {horaDe(c.fechaHoraInicio)} a {horaDe(c.fechaHoraFin)}
                      </span>{" "}
                      {/* Los espacios separan las líneas en el texto (para el control por voz), no se ven. */}
                      <span>{nombreCompleto(c.cliente)}</span>{" "}
                      <span className="text-muted-foreground">{c.servicio.nombre}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

// La agenda del salón: un día con una columna por trabajadora, o la semana de una trabajadora.
// En el móvil, un día y una trabajadora; la semana, en lista. El día, la vista y la trabajadora van en la
// dirección (?dia=2030-01-14&vista=semana&trabajadora=3), así se puede volver al mismo sitio.
export default function AdminAgenda() {
  const ahora = useAhora();
  const ancha = usePantallaAncha();
  const [params, setParams] = useSearchParams();
  const hoy = aDia(ahora);
  const dia = esDia(params.get("dia")) ? params.get("dia") : hoy;
  const semana = params.get("vista") === "semana";
  const lunes = startOfWeek(parseISO(dia), { weekStartsOn: 1 });
  const dias = semana ? Array.from({ length: 7 }, (_, i) => aDia(addDays(lunes, i))) : [dia];
  const { agenda, error, recargar } = useAgenda(dias[0], dias[dias.length - 1]);
  // Desde la ficha de una clienta («Nueva cita»), el formulario se abre con ella elegida.
  const { state } = useLocation();
  const [formulario, setFormulario] = useState(() =>
    state?.nuevaCitaPara ? { inicial: { dia, hora: null, clientaId: state.nuevaCitaPara } } : null,
  );
  const [detalle, setDetalle] = useState(null);

  const cambiar = (cambios) => {
    const siguientes = { dia, ...(semana ? { vista: "semana" } : {}), ...Object.fromEntries(params), ...cambios };
    setParams(Object.fromEntries(Object.entries(siguientes).filter(([, v]) => v != null)));
  };

  const trabajadoras = agenda?.trabajadoras ?? [];
  // Por defecto, la primera activa: a una inactiva no se le puede dar cita.
  const elegida =
    trabajadoras.find((t) => String(t.id) === params.get("trabajadora")) ??
    trabajadoras.find((t) => t.activo) ??
    trabajadoras[0];
  const unaSola = semana || !ancha;

  const hecho = (mensaje) => {
    setFormulario(null);
    setDetalle(null);
    toast.success(mensaje);
    recargar();
  };

  let franja = null;
  if (agenda) {
    const deQuien = (t) => !unaSola || t.trabajadorId === elegida?.id;
    const franjas = dias.map((d) =>
      franjaDelDia(
        agenda.turnos.filter((t) => t.fecha === d && deQuien(t)),
        agenda.citas.filter((c) => !unaSola || c.trabajador.id === elegida?.id),
        d,
      ),
    );
    franja = {
      inicio: Math.min(...franjas.map((f) => f.inicio)),
      fin: Math.max(...franjas.map((f) => f.fin)),
    };
  }

  const columnas = !elegida
    ? []
    : semana
      ? dias.map((d) => ({ clave: d, etiqueta: diaCorto(d), dia: d, trabajadora: elegida }))
      : (ancha ? trabajadoras : [elegida]).map((t) => ({ clave: t.id, etiqueta: t.nombre, dia, trabajadora: t }));

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Agenda</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Botonera
            etiqueta="Vista"
            elegida={semana ? "semana" : "dia"}
            onElegir={(v) => cambiar({ vista: v === "semana" ? "semana" : null })}
            opciones={[
              { valor: "dia", texto: "Día" },
              { valor: "semana", texto: "Semana" },
            ]}
          />
          <Button
            onClick={() => setFormulario({ inicial: { trabajadoraId: elegida?.id, dia, hora: null } })}
            disabled={!agenda}
          >
            <Plus aria-hidden="true" />
            Nueva cita
          </Button>
        </div>
      </header>

      <NavegacionDeDias
        dia={dia}
        semana={semana}
        titulo={semana ? tituloDeSemana(lunes, endOfWeek(lunes, { weekStartsOn: 1 })) : diaLargo(dia)}
        onCambiarDia={(nuevo) => cambiar({ dia: nuevo })}
      />

      {unaSola && trabajadoras.length > 1 && (
        <Botonera
          etiqueta="Trabajadora"
          elegida={elegida?.id}
          onElegir={(id) => cambiar({ trabajadora: String(id) })}
          opciones={trabajadoras.map((t) => ({ valor: t.id, texto: t.nombre }))}
        />
      )}

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar la agenda.</EstadoError>
      ) : !agenda ? (
        <Cargando>Cargando la agenda…</Cargando>
      ) : trabajadoras.length === 0 ? (
        <p className="text-muted-foreground">No hay trabajadoras activas. Dalas de alta en Equipo.</p>
      ) : semana && !ancha ? (
        <SemanaEnLista dias={dias} agenda={agenda} trabajadora={elegida} onCita={setDetalle} />
      ) : (
        <div className="overflow-x-auto pb-2">
          <div
            className="grid"
            style={{
              gridTemplateColumns: `3.5rem repeat(${columnas.length}, minmax(${semana ? "7.5rem" : "10rem"}, 1fr))`,
            }}
          >
            <ColumnaDeHoras franja={franja} />
            {columnas.map((c) => (
              <ColumnaDeAgenda
                key={c.clave}
                etiqueta={c.etiqueta}
                trabajadora={c.trabajadora}
                dia={c.dia}
                franja={franja}
                agenda={agenda}
                ahora={ahora}
                onCita={setDetalle}
                onHueco={({ trabajadora, dia: diaDelHueco, hora }) =>
                  setFormulario({ inicial: { trabajadoraId: trabajadora.id, dia: diaDelHueco, hora } })
                }
              />
            ))}
          </div>
        </div>
      )}

      {detalle && (
        <DetalleDeCita
          cita={detalle}
          ahora={ahora}
          onCerrar={() => setDetalle(null)}
          onMover={(cita) => {
            setDetalle(null);
            setFormulario({ cita });
          }}
          onHecho={hecho}
        />
      )}
      {formulario && (
        <FormularioDeCita
          cita={formulario.cita}
          inicial={formulario.inicial}
          trabajadoras={trabajadoras.filter((t) => t.activo)}
          onCerrar={() => setFormulario(null)}
          onHecho={hecho}
        />
      )}
    </div>
  );
}
