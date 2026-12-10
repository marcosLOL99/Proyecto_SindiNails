import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { formatearImporte } from "@/lib/formato";
import { faltasDelDia } from "@/lib/resumen";
import { cn } from "@/lib/utils";

import { conMayuscula, diaLargo, horaDe, nombreCompleto } from "../agenda/textos";
import { useResumen } from "./useResumen";

const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
const queYConQuien = (cita) => `${cita.servicio.nombre}, con ${cita.trabajador.nombre}`;
const diaDe = (cita) => cita.fechaHoraInicio.slice(0, 10);
const enlace = "font-semibold text-foreground underline decoration-trazo underline-offset-4 hover:decoration-2";

// La portada del panel («Hoy» en el menú): las cifras de hoy (citas, lo cobrado y lo que falta por cobrar), lo que requiere
// atención y las próximas citas (lo que queda de hoy y las de mañana).
export default function AdminResumen() {
  // El día se fija al abrir la página: si se pasa la medianoche con ella abierta, sigue siendo el de entonces.
  const [{ ahora, hoy, manana }] = useState(() => {
    const ahora = new Date();
    return { ahora, hoy: format(ahora, "yyyy-MM-dd"), manana: format(addDays(ahora, 1), "yyyy-MM-dd") };
  });
  const { resumen, error, recargar } = useResumen(hoy, manana);

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="font-display text-4xl">Hoy</h1>
        <p className="text-muted-foreground">{diaLargo(hoy)}</p>
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar el resumen.</EstadoError>
      ) : !resumen ? (
        <Cargando>Cargando el resumen…</Cargando>
      ) : (
        <Contenido resumen={resumen} ahora={ahora} hoy={hoy} manana={manana} />
      )}
    </div>
  );
}

function Contenido({ resumen, ahora, hoy, manana }) {
  const { avisos, caja, agenda } = resumen;
  const citasDe = (dia) => agenda.citas.filter((c) => diaDe(c) === dia);
  const deHoy = citasDe(hoy);
  const quedanHoy = deHoy.filter((c) => parseISO(c.fechaHoraInicio) > ahora);
  const colorDeLaTrabajadora = (cita) => colorDe(agenda.trabajadoras.find((t) => t.id === cita.trabajador.id));

  return (
    <>
      <CifrasDeHoy citas={deHoy.length} quedan={quedanHoy.length} caja={caja} hoy={hoy} />
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <RequiereAtencion avisos={avisos} porCobrar={caja.porCobrar} agenda={agenda} hoy={hoy} manana={manana} />
        <section aria-labelledby="proximas" className="grid gap-6">
          <h2 id="proximas" className="text-xl font-semibold">
            Próximas citas
          </h2>
          <ListaDeCitas
            titulo="Lo que queda de hoy"
            citas={quedanHoy}
            vacia="Hoy no quedan más citas."
            colorDe={colorDeLaTrabajadora}
          />
          <ListaDeCitas
            titulo="Mañana"
            citas={citasDe(manana)}
            vacia="Mañana no hay citas."
            colorDe={colorDeLaTrabajadora}
          />
          <Link to={`/admin/agenda?dia=${manana}`} className={cn(enlace, "justify-self-start")}>
            Ver la agenda de mañana
          </Link>
        </section>
      </div>
    </>
  );
}

function CifrasDeHoy({ citas, quedan, caja, hoy }) {
  const cifras = [
    {
      nombre: "Citas",
      valor: citas,
      detalle: `quedan ${quedan}`,
      enlace: { a: `/admin/agenda?dia=${hoy}`, texto: "Ver la agenda de hoy" },
    },
    {
      nombre: "Cobrado",
      valor: formatearImporte(caja.total),
      detalle: plural(caja.cobros.length, "cobro", "cobros"),
      enlace: { a: `/admin/caja?dia=${hoy}`, texto: "Ir a la caja" },
    },
    {
      nombre: "Por cobrar",
      valor: caja.porCobrar.length,
      detalle: caja.porCobrar.length === 1 ? "cita ya empezada" : "citas ya empezadas",
    },
  ];

  return (
    <div className="grid gap-3">
      <ul aria-label="Cifras de hoy" className="grid divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {cifras.map((c) => (
          <li
            key={c.nombre}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-3 sm:grid sm:content-start sm:px-4 sm:py-4"
          >
            <span className="text-sm font-semibold text-muted-foreground">{c.nombre}</span>
            <span className="font-display text-3xl tabular-nums">{c.valor}</span>
            <span className="text-sm text-muted-foreground">{c.detalle}</span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-6 gap-y-2">
        {cifras
          .filter((c) => c.enlace)
          .map((c) => (
            <Link key={c.nombre} to={c.enlace.a} className={enlace}>
              {c.enlace.texto}
            </Link>
          ))}
      </p>
    </div>
  );
}

// Un aviso: su título y lo que hay que hacer.
function Aviso({ titulo, children }) {
  return (
    <li className="grid gap-2 rounded-lg border border-l-4 border-l-trazo bg-card px-4 py-3">
      <h3 className="font-semibold">
        {titulo}
      </h3>
      {children}
    </li>
  );
}

function RequiereAtencion({ avisos, porCobrar, agenda, hoy, manana }) {
  const faltasHoy = faltasDelDia(agenda.ausencias, agenda.cierres, agenda.trabajadoras, hoy);
  const faltasManana = faltasDelDia(agenda.ausencias, agenda.cierres, agenda.trabajadoras, manana);
  const hayAlgo =
    avisos.sinCerrar.length + porCobrar.length + avisos.sinHorario.length + faltasHoy.length + faltasManana.length > 0;

  return (
    <section aria-labelledby="atencion" className="grid gap-4">
      <h2 id="atencion" className="text-xl font-semibold">
        Requiere atención
      </h2>
      {!hayAlgo ? (
        <p className="text-muted-foreground">Todo en orden: no hay nada pendiente.</p>
      ) : (
        <ul className="grid gap-3">
          {avisos.sinCerrar.length > 0 && (
            <Aviso titulo={plural(avisos.sinCerrar.length, "cita sin cerrar", "citas sin cerrar")}>
              <p className="text-sm text-muted-foreground">
                De los últimos 30 días: ya pasaron y no se han cobrado ni marcado «No vino».
              </p>
              <ul aria-label="Citas sin cerrar" className="grid gap-1">
                {avisos.sinCerrar.map((cita) => (
                  <li key={cita.id}>
                    <Link to={`/admin/agenda?dia=${diaDe(cita)}`} className="group grid gap-x-3 py-2 sm:grid-cols-[9rem_1fr]">
                      <span className="tabular-nums text-muted-foreground">
                        {conMayuscula(format(parseISO(cita.fechaHoraInicio), "EEE d MMM, HH:mm", { locale: es }))}
                      </span>{" "}
                      <span>
                        <span className="font-semibold underline decoration-trazo underline-offset-4 group-hover:decoration-2">
                          {nombreCompleto(cita.cliente)}
                        </span>{" "}
                        <span className="text-sm text-muted-foreground">{queYConQuien(cita)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Aviso>
          )}

          {porCobrar.length > 0 && (
            <Aviso
              titulo={plural(porCobrar.length, "cita de hoy por cobrar", "citas de hoy por cobrar")}
            >
              <p className="text-sm text-muted-foreground">
                {porCobrar.length === 1
                  ? "Ya ha empezado y aún no se ha cobrado."
                  : "Ya han empezado y aún no se han cobrado."}
              </p>
              <Link to={`/admin/caja?dia=${hoy}`} className={cn(enlace, "justify-self-start")}>
                Cobrar en la caja
              </Link>
            </Aviso>
          )}

          {avisos.sinHorario.length > 0 && (
            <Aviso titulo="Sin horario habitual">
              <p className="text-sm text-muted-foreground">
                Pueden recibir citas, pero no reciben turnos nuevos: cuando se acaben los que tienen, nadie podrá
                reservar con ellas.
              </p>
              <ul className="grid gap-1">
                {avisos.sinHorario.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3">
                    <span aria-hidden="true" className={cn("size-2.5 rounded-full", colorDe(t).fondo)} />
                    <span>{nombreCompleto(t)}</span>
                    <Link
                      to={`/admin/horarios?trabajadora=${t.id}`}
                      aria-label={`Ponerle horario a ${nombreCompleto(t)}`}
                      className={enlace}
                    >
                      Ponerle horario
                    </Link>
                  </li>
                ))}
              </ul>
            </Aviso>
          )}

          {faltasHoy.length + faltasManana.length > 0 && (
            <Aviso titulo="Ausencias de hoy y mañana">
              <Faltas titulo="Hoy" etiqueta="Faltas de hoy" faltas={faltasHoy} />
              <Faltas titulo="Mañana" etiqueta="Faltas de mañana" faltas={faltasManana} />
              <Link to="/admin/ausencias" className={cn(enlace, "justify-self-start")}>
                Ver las ausencias
              </Link>
            </Aviso>
          )}
        </ul>
      )}
    </section>
  );
}

function Faltas({ titulo, etiqueta, faltas }) {
  if (faltas.length === 0) return null;
  return (
    <div className="grid gap-1">
      <p className="text-sm font-semibold text-muted-foreground">{titulo}</p>
      <ul aria-label={etiqueta} className="grid gap-1">
        {faltas.map((f, i) => (
          <li key={i}>
            <span className="font-semibold">{f.quien ?? "El salón cierra"}:</span> {f.motivo}, {f.cuando}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListaDeCitas({ titulo, citas, vacia, colorDe }) {
  const id = `citas-${titulo}`.replace(/\s+/g, "-");
  return (
    <div className="grid gap-2">
      <h3 id={id} className="text-sm font-semibold text-muted-foreground">
        {titulo}
      </h3>
      {citas.length === 0 ? (
        <p className="text-muted-foreground">{vacia}</p>
      ) : (
        <ul aria-labelledby={id} className="grid gap-2">
          {citas.map((cita) => (
            <li
              key={cita.id}
              className={cn("flex items-center gap-4 rounded-lg border border-l-4 bg-card px-4 py-3", colorDe(cita).borde)}
            >
              <span className="tabular-nums text-muted-foreground">{horaDe(cita.fechaHoraInicio)}</span>
              <div className="min-w-0">
                <p className="font-semibold">{nombreCompleto(cita.cliente)}</p>
                <p className="text-sm text-muted-foreground">{queYConQuien(cita)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
