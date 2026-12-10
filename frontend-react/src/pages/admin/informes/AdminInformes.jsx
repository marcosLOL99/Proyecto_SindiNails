import { format } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { formatearImporte, formatearPorcentaje } from "@/lib/formato";
import {
  TIPOS_DE_PERIODO,
  comparacionDe,
  etiquetaDelTramo,
  formatearHoras,
  moverPeriodo,
  periodoDeLaDireccion,
  textoDeVariacion,
  tituloDelPeriodo,
  variacion,
} from "@/lib/informes";
import { cn } from "@/lib/utils";

import { useInforme } from "./useInforme";

const TEXTOS = {
  semana: { anterior: "Semana anterior", siguiente: "Semana siguiente", actual: "Esta semana" },
  mes: { anterior: "Mes anterior", siguiente: "Mes siguiente", actual: "Este mes" },
  año: { anterior: "Año anterior", siguiente: "Año siguiente", actual: "Este año" },
};

const sinCancelar = (informe) => informe.citas.total - informe.citas.canceladas;
const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

// Los informes del panel: las cifras de una semana, un mes o un año (comparadas con el periodo anterior), lo
// cobrado día a día (o mes a mes), los servicios más pedidos, cada trabajadora, las citas perdidas y las clientas.
// El periodo va en la dirección (?periodo=mes&desde=2026-12-01).
export default function AdminInformes() {
  const [params, setParams] = useSearchParams();
  const hoy = new Date();
  const periodo = periodoDeLaDireccion(params, hoy);
  const comparacion = comparacionDe(periodo, hoy);
  const { informe, anterior, error, recargar } = useInforme(periodo, comparacion);
  const textos = TEXTOS[periodo.tipo];
  const ir = ({ tipo, desde }) => setParams({ periodo: tipo, desde });

  return (
    <div className="grid gap-8">
      <header className="grid gap-4">
        <h1 className="font-display text-4xl">Informes</h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <fieldset>
            <legend className="sr-only">Periodo</legend>
            <div className="flex gap-2">
              {TIPOS_DE_PERIODO.map((t) => (
                <label key={t.valor} className="cursor-pointer">
                  <input
                    type="radio"
                    name="periodo"
                    className="peer sr-only"
                    checked={periodo.tipo === t.valor}
                    onChange={() => ir(moverPeriodo({ tipo: t.valor, desde: periodo.desde }, 0))}
                  />
                  <span className="flex min-h-11 items-center rounded-full border px-4 font-semibold transition-colors hover:bg-secondary peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                    {t.nombre}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <nav aria-label="Periodos" className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="icon" aria-label={textos.anterior} onClick={() => ir(moverPeriodo(periodo, -1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              onClick={() => ir(moverPeriodo({ tipo: periodo.tipo, desde: format(hoy, "yyyy-MM-dd") }, 0))}
            >
              {textos.actual}
            </Button>
            <Button variant="outline" size="icon" aria-label={textos.siguiente} onClick={() => ir(moverPeriodo(periodo, 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
            <p aria-live="polite" className="px-2 text-lg font-semibold">
              {tituloDelPeriodo(periodo)}
            </p>
          </nav>
        </div>
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar el informe.</EstadoError>
      ) : !informe ? (
        <Cargando>Cargando el informe…</Cargando>
      ) : (
        <>
          <Cifras informe={informe} anterior={anterior} tipo={periodo.tipo} aEstasAlturas={comparacion.aEstasAlturas} />
          <LoCobrado informe={informe} tipo={periodo.tipo} />
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <ServiciosMasPedidos servicios={informe.servicios} />
            <div className="grid gap-8">
              <CitasPerdidas citas={informe.citas} />
              <ClientasQueVinieron clientas={informe.clientas} />
            </div>
          </div>
          <PorTrabajadora trabajadoras={informe.trabajadoras} />
        </>
      )}
    </div>
  );
}

// Las cuatro cifras del periodo, cada una con su comparación (si la hay).
function Cifras({ informe, anterior, tipo, aEstasAlturas }) {
  const comparada = (actual, antes) => textoDeVariacion(variacion(actual, antes), tipo, aEstasAlturas);
  const cifras = [
    {
      nombre: "Cobrado",
      valor: formatearImporte(informe.cobrado),
      detalle: plural(informe.cobros, "cobro", "cobros"),
      cambio: comparada(informe.cobrado, anterior.cobrado),
    },
    { nombre: "Citas", valor: sinCancelar(informe), cambio: comparada(sinCancelar(informe), sinCancelar(anterior)) },
    {
      nombre: "Ocupación",
      valor: informe.ocupacion === null ? "—" : formatearPorcentaje(informe.ocupacion),
      detalle: informe.ocupacion === null ? "sin turnos" : "del equipo",
    },
    {
      nombre: "Clientas nuevas",
      valor: informe.clientas.nuevas,
      detalle: `y ${plural(informe.clientas.habituales, "habitual", "habituales")}`,
      cambio: comparada(informe.clientas.nuevas, anterior.clientas.nuevas),
    },
  ];

  return (
    <ul aria-label="Cifras del periodo" className="grid grid-cols-2 border-y lg:grid-cols-4">
      {cifras.map((c, i) => (
        <li
          key={c.nombre}
          className={cn(
            "grid content-start gap-1 px-4 py-4",
            i % 2 === 1 && "border-l",
            i >= 2 && "border-t lg:border-t-0",
            i === 2 && "lg:border-l",
          )}
        >
          <span className="text-sm font-semibold text-muted-foreground">{c.nombre}</span>
          <span className="font-display text-3xl tabular-nums">{c.valor}</span>
          {c.detalle && <span className="text-sm text-muted-foreground">{c.detalle}</span>}
          {c.cambio && <span className="text-sm">{c.cambio}</span>}
        </li>
      ))}
    </ul>
  );
}

// Lo cobrado en barras (de HTML): cada barra dice su día (o mes) y su importe al lector de pantalla.
function LoCobrado({ informe, tipo }) {
  const porMeses = tipo === "año";
  const maximo = Math.max(...informe.ingresos.map((i) => i.importe));
  const mejor = informe.ingresos.find((i) => i.importe === maximo);

  return (
    <section aria-labelledby="titulo-cobrado" className="grid gap-3">
      <h2 id="titulo-cobrado" className="font-display text-2xl">
        Lo cobrado
      </h2>
      {informe.cobrado === 0 ? (
        <p className="text-muted-foreground">En este periodo no hay cobros.</p>
      ) : (
        <>
          <ol
            aria-label={porMeses ? "Lo cobrado mes a mes" : "Lo cobrado día a día"}
            className="flex h-48 items-end gap-0.5 border-b border-trazo sm:gap-1"
          >
            {informe.ingresos.map((ingreso, i) => {
              const etiqueta = etiquetaDelTramo(ingreso.fecha, tipo);
              const conEtiqueta = tipo !== "mes" || i % 7 === 0;
              return (
                <li key={ingreso.fecha} className="relative flex h-full min-w-0 flex-1 flex-col justify-end">
                  <span className="sr-only">
                    {`${etiqueta.larga}: ${formatearImporte(ingreso.importe)} (${plural(ingreso.cobros, "cobro", "cobros")})`}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn("rounded-t-sm", ingreso.importe > 0 ? "bg-trazo" : "bg-transparent")}
                    style={{ height: `${(ingreso.importe / maximo) * 100}%` }}
                  />
                  {conEtiqueta && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-6 left-0 whitespace-nowrap text-xs text-muted-foreground"
                    >
                      {etiqueta.corta}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-6 text-sm">
            {porMeses ? "El mejor mes" : "El mejor día"}: {etiquetaDelTramo(mejor.fecha, tipo).larga}, con{" "}
            {formatearImporte(mejor.importe)}.
          </p>
        </>
      )}
    </section>
  );
}

function ServiciosMasPedidos({ servicios }) {
  const maximo = Math.max(1, ...servicios.map((s) => s.citas));

  return (
    <section aria-labelledby="titulo-servicios" className="grid gap-3">
      <h2 id="titulo-servicios" className="font-display text-2xl">
        Servicios más pedidos
      </h2>
      {servicios.length === 0 ? (
        <p className="text-muted-foreground">Sin servicios pedidos en este periodo.</p>
      ) : (
        <ol aria-label="Servicios más pedidos" className="grid gap-3">
          {servicios.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1">
              <span className="break-words font-semibold">{s.nombre}</span>
              <span className="tabular-nums text-muted-foreground">{plural(s.citas, "cita", "citas")}</span>
              <span aria-hidden="true" className="col-span-2 h-1.5 rounded-full bg-secondary">
                <span className="block h-full rounded-full bg-trazo" style={{ width: `${(s.citas / maximo) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CitasPerdidas({ citas }) {
  const filas = [
    { nombre: "Canceladas", cuantas: citas.canceladas },
    { nombre: "No vino", cuantas: citas.noVino },
  ];

  return (
    <section aria-labelledby="titulo-perdidas" className="grid gap-3">
      <h2 id="titulo-perdidas" className="font-display text-2xl">
        Citas perdidas
      </h2>
      {citas.total === 0 ? (
        <p className="text-muted-foreground">En este periodo no hay citas.</p>
      ) : (
        <ul aria-label="Citas perdidas" className="divide-y border-y">
          {filas.map((f) => (
            <li key={f.nombre} className="flex justify-between gap-4 px-2 py-2">
              <span className="font-semibold">{f.nombre}</span>
              <span className="tabular-nums">
                {f.cuantas} de {citas.total} ({formatearPorcentaje(f.cuantas / citas.total)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ClientasQueVinieron({ clientas }) {
  const filas = [
    { nombre: "Nuevas", cuantas: clientas.nuevas },
    { nombre: "Habituales", cuantas: clientas.habituales },
  ];

  return (
    <section aria-labelledby="titulo-clientas" className="grid gap-3">
      <h2 id="titulo-clientas" className="font-display text-2xl">
        Clientas que vinieron
      </h2>
      {clientas.nuevas + clientas.habituales === 0 ? (
        <p className="text-muted-foreground">En este periodo no vino ninguna clienta.</p>
      ) : (
        <ul aria-label="Clientas que vinieron" className="divide-y border-y">
          {filas.map((f) => (
            <li key={f.nombre} className="flex justify-between gap-4 px-2 py-2">
              <span className="font-semibold">{f.nombre}</span>
              <span className="tabular-nums">{f.cuantas}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PorTrabajadora({ trabajadoras }) {
  return (
    <section aria-labelledby="titulo-trabajadoras" className="grid gap-3">
      <h2 id="titulo-trabajadoras" className="font-display text-2xl">
        Por trabajadora
      </h2>
      {trabajadoras.length === 0 ? (
        <p className="text-muted-foreground">Nadie del equipo tuvo turnos ni citas en este periodo.</p>
      ) : (
        // En el móvil la tabla no cabe y se desplaza: con el foco, también con las flechas del teclado.
        <div
          role="group"
          aria-labelledby="titulo-trabajadoras"
          tabIndex={0}
          className="overflow-x-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table aria-label="Por trabajadora" className="w-full min-w-[32rem] border-y text-left">
            <thead>
              <tr className="border-b text-sm text-muted-foreground">
                <th scope="col" className="px-2 py-2 font-semibold">Trabajadora</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Citas</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Ocupación</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Cobrado</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {trabajadoras.map((t) => (
                <tr key={t.id}>
                  <th scope="row" className="px-2 py-3 font-semibold">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", colorDe(t).fondo)} />
                      {t.nombre} {t.apellidos}
                    </span>
                  </th>
                  <td className="px-2 py-3 text-right tabular-nums">{t.citas}</td>
                  <td className="px-2 py-3 text-right tabular-nums">
                    {t.ocupacion === null ? "—" : formatearPorcentaje(t.ocupacion)}
                    <span className="block text-sm text-muted-foreground">
                      {t.ocupacion === null
                        ? "sin turnos"
                        : `${formatearHoras(t.minutosConCita)} de ${formatearHoras(t.minutosDeTurno)}`}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums">{formatearImporte(t.cobrado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
