import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { addMinutes, format, isSameDay, parse } from "date-fns";
import { es } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Cargando, EstadoError } from "@/components/estados/Estados";
import { datosDelSalon } from "@/lib/datosDelSalon";
import { formatearPrecio } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { useReserva } from "./useReserva";

// Reservar un servicio (dirección "Trazo", ver DISENO.md): tres preguntas de arriba abajo
// separadas por líneas finas, y el resumen con el botón. En el móvil el resumen es una barra
// fija abajo; en escritorio, una columna fija a la derecha. Es un solo elemento para las dos.

const HORA_DE_LA_TARDE = "14:00";

const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const fechaLarga = (dia) => format(dia, "PPPP", { locale: es });
// En el resumen y la confirmación, sin el año: la reserva es para las próximas semanas.
const fechaDeLaCita = (dia) => conMayuscula(format(dia, "EEEE, d 'de' MMMM", { locale: es }));
const horaDeFin = (hora, minutos) =>
  format(addMinutes(parse(hora, "HH:mm", new Date()), minutos), "HH:mm");

// El calendario en español: botones de mes, nombre de cada día ("Hoy, lunes, 14 de enero de 2030")
// y título del mes ("Enero de 2030").
const etiquetasDelCalendario = {
  labelPrevious: () => "Mes anterior",
  labelNext: () => "Mes siguiente",
  labelNav: () => "Cambiar de mes",
  labelDayButton: (dia, modificadores) =>
    `${modificadores.today ? "Hoy, " : ""}${fechaLarga(dia)}`,
};
const formatosDelCalendario = {
  formatCaption: (mes) => conMayuscula(format(mes, "LLLL 'de' yyyy", { locale: es })),
};
// Días en círculo, del tamaño de un dedo (44 px) y sin relleno, para que quepan en 360 px.
// Los no disponibles, tachados; hoy, en violeta y en negrita.
const clasesDelCalendario = {
  root: "w-full",
  month_caption: "flex h-[--cell-size] items-center px-1 font-semibold",
  caption_label: "text-base",
  nav: "absolute right-0 top-0 flex items-center gap-1",
  day: "relative flex-1 p-0 text-center",
  today: "[&_button]:font-extrabold [&_button]:text-primary [&_button[data-selected-single=true]]:text-primary-foreground",
  disabled: "[&_button]:text-muted-foreground [&_button]:line-through [&_button]:opacity-60",
  week: "mt-1 flex w-full",
};

function Paso({ id, titulo, children }) {
  return (
    <section aria-labelledby={id} className="border-t border-border py-8">
      <h2 id={id} className="font-display text-3xl font-medium">
        {titulo}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

// Una píldora que se elige (profesional u hora): con borde fino; la elegida, en lila.
// scroll-mb: en el móvil, al llegar con el tabulador, que no quede bajo la barra del resumen.
function Opcion({ elegida, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 min-w-[5.5rem] scroll-mb-32 items-center justify-center rounded-full border px-5 font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        elegida
          ? "border-primary bg-secondary text-secondary-foreground"
          : "border-input bg-background hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function GrupoDeHoras({ titulo, horas, hora, onElegir }) {
  if (horas.length === 0) return null;
  const id = `horas-${titulo.toLowerCase()}`;
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="text-sm font-semibold text-muted-foreground">
        {titulo}
      </h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {horas.map((h) => (
          <li key={h}>
            <Opcion elegida={hora === h} onClick={() => onElegir(h)}>
              {h}
            </Opcion>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Horas({ horas, hora, onElegir }) {
  const manana = horas.filter((h) => h < HORA_DE_LA_TARDE);
  const tarde = horas.filter((h) => h >= HORA_DE_LA_TARDE);
  return (
    <div className="space-y-6">
      <GrupoDeHoras titulo="Mañana" horas={manana} hora={hora} onElegir={onElegir} />
      <GrupoDeHoras titulo="Tarde" horas={tarde} hora={hora} onElegir={onElegir} />
    </div>
  );
}

// Lo que falta por elegir, mientras no hay hora.
const pista = (trabajadora, dia) =>
  !trabajadora ? "Elige con quién, qué día y a qué hora." : !dia ? "Elige qué día y a qué hora." : "Elige a qué hora.";

function Resumen({ servicio, trabajadora, dia, hora, enviando, errorAlReservar, onReservar }) {
  const fila = "lg:border-t lg:border-border lg:py-3";
  const etiqueta = "text-sm text-muted-foreground max-lg:sr-only";
  // En el móvil, la barra solo aparece cuando hay algo que reservar o un aviso que dar.
  const enElMovil = hora || errorAlReservar ? "" : "max-lg:hidden";
  return (
    <aside
      aria-labelledby="titulo-resumen"
      className={cn(enElMovil, "fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm sm:px-6 lg:sticky lg:top-20 lg:z-auto lg:self-start lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none")}
    >
      <h2 id="titulo-resumen" className="sr-only font-display text-3xl font-medium lg:not-sr-only">
        Tu cita
      </h2>
      <div className="flex items-center gap-3 lg:mt-4 lg:block">
        <dl className="min-w-0 flex-1 text-sm lg:text-base">
          <div className={cn(fila, "max-lg:hidden")}>
            <dt className={etiqueta}>Servicio</dt>
            <dd className="font-semibold">{servicio.nombre}</dd>
          </div>
          {trabajadora && (
            <div className={cn(fila, "max-lg:hidden")}>
              <dt className={etiqueta}>Con</dt>
              <dd>{trabajadora.nombre}</dd>
            </div>
          )}
          {dia && (
            <div className={fila}>
              <dt className={etiqueta}>Día</dt>
              <dd>{fechaDeLaCita(dia)}</dd>
            </div>
          )}
          {hora && (
            <div className={fila}>
              <dt className={etiqueta}>Hora</dt>
              <dd className="font-semibold">
                de {hora} a {horaDeFin(hora, servicio.duracionEnMinutos)}
              </dd>
            </div>
          )}
        </dl>
        {!hora && (
          <p className="min-w-0 flex-1 text-sm text-muted-foreground lg:border-t lg:border-border lg:py-3 lg:text-base">
            {pista(trabajadora, dia)}
          </p>
        )}
        <Button
          size="lg"
          onClick={onReservar}
          disabled={!hora || enviando}
          className="shrink-0 px-6 lg:mt-4 lg:w-full"
        >
          {enviando ? "Reservando…" : hora ? `Reservar a las ${hora}` : "Reservar"}
        </Button>
      </div>
      {errorAlReservar && (
        <p role="alert" className="mt-3 font-semibold text-destructive">
          {errorAlReservar}
        </p>
      )}
    </aside>
  );
}

// El momento de la página: el trazo dibuja el círculo del logo alrededor de la hora reservada.
// Con "reducir movimiento", el círculo aparece ya dibujado (regla global de index.css).
function Confirmacion({ cita }) {
  const titulo = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    titulo.current?.focus();
  }, []);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 pb-20 pt-12 text-center sm:px-6 md:pt-20">
      <div className="relative size-44">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r="48"
            fill="none"
            pathLength="100"
            strokeDasharray="100"
            strokeLinecap="round"
            strokeWidth="1"
            className="stroke-trazo animate-[trazo_1.4s_ease-out_both]"
          />
        </svg>
        <p className="absolute inset-0 flex items-center justify-center font-display text-5xl font-medium tabular-nums">
          {cita.hora}
        </p>
        <span aria-hidden="true" className="absolute -right-1 top-3 text-3xl leading-none text-destello">
          ✦
        </span>
      </div>
      <h1 ref={titulo} tabIndex={-1} className="mt-10 text-balance font-display text-4xl font-medium focus:outline-none sm:text-5xl">
        Tu cita está reservada
      </h1>
      <p className="mt-4 text-balance text-lg">
        {cita.servicio.nombre} con {cita.trabajadora.nombre}
      </p>
      <p className="mt-1 text-balance text-lg text-muted-foreground">
        {fechaDeLaCita(cita.dia)}, de {cita.hora} a{" "}
        {horaDeFin(cita.hora, cita.servicio.duracionEnMinutos)}
      </p>
      <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link to="/dashboard">Ver mis citas</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/servicios">Reservar otro servicio</Link>
        </Button>
      </div>
    </div>
  );
}

export default function ReservarCita() {
  const { servicioId } = useParams();
  const {
    servicio,
    trabajadores,
    diasBloqueados,
    mesVisible,
    setMesVisible,
    horasDisponibles,
    trabajadora,
    elegirTrabajadora,
    dia,
    setDia,
    hora,
    setHora,
    loading,
    error,
    loadingHoras,
    errorHoras,
    loadingDias,
    enviando,
    confirmar,
  } = useReserva(servicioId);
  const [errorAlReservar, setErrorAlReservar] = useState(null);
  const [citaReservada, setCitaReservada] = useState(null);

  // Cualquier elección nueva retira el aviso del intento anterior.
  const tras = (elegir) => (valor) => {
    setErrorAlReservar(null);
    elegir(valor);
  };

  // Volver a pulsar el día elegido no cambia nada: ni se desmarca ni se recargan sus horas.
  const elegirDia = (nuevo) => {
    if (dia && isSameDay(nuevo, dia)) return;
    tras(setDia)(nuevo);
  };

  const reservar = async () => {
    setErrorAlReservar(null);
    try {
      await confirmar();
      setCitaReservada({ servicio, trabajadora, dia, hora });
    } catch (err) {
      console.error("Error al confirmar la reserva:", err);
      setErrorAlReservar(
        err.response?.data?.message ||
          "No se pudo confirmar la reserva. El horario podría no estar ya disponible.",
      );
    }
  };

  if (loading) return <Cargando className="py-24">Preparando tu reserva…</Cargando>;
  if (error) return <EstadoError className="py-24">{error}</EstadoError>;
  if (citaReservada) return <Confirmacion cita={citaReservada} />;

  return (
    // pb-44: en el móvil, que el final de la página no quede bajo la barra del resumen.
    <div className="mx-auto max-w-6xl px-4 pb-44 pt-8 sm:px-6 md:pt-12 lg:pb-20">
      <Link
        to="/servicios"
        className="inline-flex h-11 items-center rounded-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Volver a servicios
      </Link>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div className="max-w-2xl">
          <h1 className="mt-4 text-balance break-words font-display text-4xl font-medium sm:text-5xl">
            {servicio.nombre}
          </h1>
          <p className="mb-8 mt-3 flex gap-6 text-lg text-muted-foreground">
            <span>{servicio.duracionEnMinutos} min</span>
            <span className="tabular-nums">{formatearPrecio(servicio.precio)}</span>
          </p>

          <Paso id="paso-profesional" titulo="¿Con quién?">
            {trabajadores.length === 0 && (
              <p className="text-muted-foreground">
                Ahora mismo este servicio no se puede reservar por la web: llámanos al{" "}
                <a
                  href={datosDelSalon.telefono.enlace}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {datosDelSalon.telefono.texto}
                </a>
                .
              </p>
            )}
            <ul className="flex flex-wrap gap-2">
              {trabajadores.map((t) => (
                <li key={t.id}>
                  <Opcion elegida={trabajadora?.id === t.id} onClick={() => tras(elegirTrabajadora)(t)}>
                    {t.nombre}
                  </Opcion>
                </li>
              ))}
            </ul>
          </Paso>

          {trabajadora && (
            <Paso id="paso-dia" titulo="¿Qué día?">
              <Calendar
                mode="single"
                // Volver a pulsar el día elegido no lo desmarca (si no, la hora quedaría sin día).
                required
                selected={dia}
                onSelect={elegirDia}
                disabled={[...diasBloqueados, { before: new Date() }]}
                month={mesVisible}
                onMonthChange={setMesVisible}
                locale={es}
                labels={etiquetasDelCalendario}
                formatters={formatosDelCalendario}
                classNames={clasesDelCalendario}
                className="max-w-sm p-0 [--cell-size:2.75rem]"
                footer={
                  loadingDias ? (
                    <p className="pt-3 text-sm text-muted-foreground">Comprobando los días libres…</p>
                  ) : null
                }
              />
            </Paso>
          )}

          {dia && (
            <Paso id="paso-hora" titulo="¿A qué hora?">
              {loadingHoras ? (
                <Cargando className="items-start py-2 text-left">Buscando horas libres…</Cargando>
              ) : errorHoras ? (
                <p role="alert" className="font-semibold text-destructive">
                  {errorHoras}
                </p>
              ) : horasDisponibles.length > 0 ? (
                <Horas horas={horasDisponibles} hora={hora} onElegir={tras(setHora)} />
              ) : (
                <p className="text-muted-foreground">No quedan horas libres este día. Prueba con otro.</p>
              )}
            </Paso>
          )}
        </div>

        {trabajadores.length > 0 && (
          <Resumen
            servicio={servicio}
            trabajadora={trabajadora}
            dia={dia}
            hora={hora}
            enviando={enviando}
            errorAlReservar={errorAlReservar}
            onReservar={reservar}
          />
        )}
      </div>
    </div>
  );
}
