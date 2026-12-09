import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format, isBefore, isToday, parseISO, startOfDay, startOfWeek, addDays } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { esDia } from "@/lib/agenda";
import { DIAS_DE_LA_SEMANA, describirTramos, tramosPorDia } from "@/lib/horarios";
import { cn } from "@/lib/utils";

import NavegacionDeDias from "../NavegacionDeDias";
import FormularioDeDia from "./FormularioDeDia";
import FormularioDeHorario from "./FormularioDeHorario";
import { useEquipoActivo, useHorarioDe } from "./useHorarios";

const aDia = (fecha) => format(fecha, "yyyy-MM-dd");
const lunesDe = (dia) => aDia(startOfWeek(parseISO(dia), { weekStartsOn: 1 }));
const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const diaLargo = (fecha) => format(parseISO(fecha), "EEEE d 'de' MMMM", { locale: es });

// "14–20 ene" o "27 ene – 2 feb".
function tituloDeLaSemana(lunes) {
  const inicio = parseISO(lunes);
  const fin = addDays(inicio, 6);
  return inicio.getMonth() === fin.getMonth()
    ? `${format(inicio, "d")}–${format(fin, "d MMM", { locale: es })}`
    : `${format(inicio, "d MMM", { locale: es })} – ${format(fin, "d MMM", { locale: es })}`;
}

const etiqueta = "rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground";

// El horario de cada trabajadora que puede recibir citas: su horario habitual (genera sus turnos 8 semanas por
// delante) y sus días, semana a semana, que se pueden cambiar a mano y volver después al horario habitual.
// La trabajadora y la semana van en la dirección (?trabajadora=3&semana=2030-01-14), así se vuelve al mismo sitio.
export default function AdminHorarios() {
  const { equipo, error, recargar } = useEquipoActivo();
  const [params, setParams] = useSearchParams();
  const semana = params.get("semana");
  const lunes = lunesDe(esDia(semana) ? semana : aDia(new Date()));
  const trabajadora = equipo?.find((t) => String(t.id) === params.get("trabajadora")) ?? equipo?.[0];
  const ir = (cambios) => setParams({ trabajadora: String(trabajadora.id), semana: lunes, ...cambios });

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-4xl">Horarios</h1>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar el equipo.</EstadoError>
      ) : !equipo ? (
        <Cargando>Cargando el equipo…</Cargando>
      ) : equipo.length === 0 ? (
        <EstadoVacio titulo="Nadie puede recibir citas">
          En «Equipo», da de alta a las trabajadoras o marca que pueden recibir citas.
        </EstadoVacio>
      ) : (
        <>
          <fieldset>
            <legend className="sr-only">Trabajadora</legend>
            <div className="flex flex-wrap gap-2">
              {equipo.map((t) => (
                <label key={t.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="trabajadora"
                    className="peer sr-only"
                    checked={t.id === trabajadora.id}
                    onChange={() => ir({ trabajadora: String(t.id) })}
                  />
                  <span className="flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold transition-colors hover:bg-secondary peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                    <span aria-hidden="true" className={cn("size-2.5 rounded-full", colorDe(t).fondo)} />
                    {t.nombre} {t.apellidos}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <HorarioDeTrabajadora key={trabajadora.id} trabajadora={trabajadora} lunes={lunes} onCambiarSemana={(nuevo) => ir({ semana: nuevo })} />
        </>
      )}
    </div>
  );
}

function HorarioDeTrabajadora({ trabajadora, lunes, onCambiarSemana }) {
  const h = useHorarioDe(trabajadora.id, lunes);
  const [editandoHorario, setEditandoHorario] = useState(false);
  const [cambiando, setCambiando] = useState(null); // el día que se cambia a mano
  const [volviendo, setVolviendo] = useState(null); // el día que está volviendo al horario habitual
  const botonesCambiar = useRef({});
  const hoy = startOfDay(new Date());

  const volver = async (fecha) => {
    setVolviendo(fecha);
    try {
      await h.volverAlHabitual(fecha);
      // El botón pulsado desaparece: el foco pasa a «Cambiar» del mismo día.
      botonesCambiar.current[fecha]?.focus();
      toast.success("El día vuelve a su horario habitual.");
    } catch (error) {
      toast.error(error.response?.data?.message ?? "No se pudo volver al horario habitual.");
    } finally {
      setVolviendo(null);
    }
  };

  return (
    <>
      <section aria-labelledby="titulo-horario" className="grid max-w-2xl gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-horario" className="font-display text-2xl">
            Horario habitual
          </h2>
          {h.horario && (
            <Button variant="outline" onClick={() => setEditandoHorario(true)}>
              <Pencil aria-hidden="true" />
              Editar horario
            </Button>
          )}
        </div>
        {h.errorDelHorario ? (
          <EstadoError onReintentar={h.recargarHorario}>No se pudo cargar su horario.</EstadoError>
        ) : !h.horario ? (
          <Cargando>Cargando su horario…</Cargando>
        ) : (
          <>
            <ul aria-label="Horario habitual" className="divide-y border-y">
              {tramosPorDia(h.horario).map((tramos, i) => (
                <li key={DIAS_DE_LA_SEMANA[i].clave} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 px-2 py-2">
                  <span className="font-semibold">{DIAS_DE_LA_SEMANA[i].nombre}</span>
                  <span className={cn("tabular-nums", tramos.length === 0 && "text-muted-foreground")}>
                    {describirTramos(tramos)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Sus turnos se crean solos hasta 8 semanas por delante. Los días cambiados a mano no se tocan.
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="titulo-dias" className="grid max-w-3xl gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-dias" className="font-display text-2xl">
            Próximos días
          </h2>
          <NavegacionDeDias
            dia={lunes}
            semana
            titulo={tituloDeLaSemana(lunes)}
            onCambiarDia={(dia) => onCambiarSemana(lunesDe(dia))}
          />
        </div>
        {h.errorDeLosDias ? (
          <EstadoError onReintentar={h.recargarDias}>No se pudieron cargar sus días.</EstadoError>
        ) : !h.dias ? (
          <Cargando>Cargando sus días…</Cargando>
        ) : (
          <ul aria-label="Días de la semana" className="divide-y border-y">
            {h.dias.map((d) => {
              const fecha = parseISO(d.fecha);
              const largo = diaLargo(d.fecha);
              return (
                <li
                  key={d.fecha}
                  aria-current={isToday(fecha) ? "date" : undefined}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 py-3"
                >
                  <span className="flex w-52 items-center gap-2 font-semibold">
                    {conMayuscula(largo)}
                    {isToday(fecha) && <span className={etiqueta}>Hoy</span>}
                  </span>
                  <span className="flex flex-1 flex-wrap items-center gap-2">
                    <span className={cn("tabular-nums", d.tramos.length === 0 && "text-muted-foreground")}>
                      {describirTramos(d.tramos)}
                    </span>
                    {d.cambiado && <span className={etiqueta}>Cambiado</span>}
                  </span>
                  {!isBefore(fecha, hoy) && (
                    <span className="flex gap-2">
                      <Button
                        ref={(boton) => (botonesCambiar.current[d.fecha] = boton)}
                        variant="outline"
                        size="sm"
                        aria-label={`Cambiar el ${largo}`}
                        onClick={() => setCambiando(d)}
                      >
                        Cambiar
                      </Button>
                      {d.cambiado && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Volver al habitual el ${largo}`}
                          disabled={volviendo === d.fecha}
                          onClick={() => volver(d.fecha)}
                        >
                          Volver al habitual
                        </Button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editandoHorario && (
        <FormularioDeHorario
          trabajadora={trabajadora}
          horario={h.horario}
          guardar={h.guardar}
          onCerrar={() => setEditandoHorario(false)}
        />
      )}
      {cambiando && (
        <FormularioDeDia
          dia={cambiando}
          diaLargo={diaLargo(cambiando.fecha)}
          guardar={h.cambiar}
          onCerrar={() => setCambiando(null)}
        />
      )}
    </>
  );
}
