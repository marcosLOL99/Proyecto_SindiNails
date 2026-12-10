import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import { formatearPrecio } from "@/lib/formato";
import { useCatalogo } from "./useCatalogo";

// El ancla de cada tipo en la dirección: "Tratamiento Facial" → "#tratamiento-facial".
const anclaDe = (nombre) =>
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Los id fijos de la web alrededor de esta página (App.jsx y Navbar.jsx): ningún ancla puede usarlos.
// Los de esta página llevan guion bajo ("tipo_3"), que un ancla nunca tiene.
const IDS_DE_LA_WEB = ["contenido", "menu-movil"];

// El ancla de cada tipo, sin repetir: si dos nombres dan la misma («Uñas» y «¡Unas!»), la segunda lleva
// un número («#unas-2»); un nombre sin letras ni números se queda en «#tipo». Por id de tipo.
const anclasDe = (tipos) => {
  const usadas = new Set(IDS_DE_LA_WEB);
  return new Map(
    tipos.map((tipo) => {
      const base = anclaDe(tipo.nombre) || "tipo";
      let ancla = base;
      for (let n = 2; usadas.has(ancla); n++) ancla = `${base}-${n}`;
      usadas.add(ancla);
      return [tipo.id, ancla];
    }),
  );
};

function Servicio({ servicio, onReservar }) {
  const idNombre = `servicio_${servicio.id}`;
  return (
    // En el móvil, el botón va debajo; desde sm, en la misma fila que el precio.
    <li
      aria-labelledby={idNombre}
      className="grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-3 py-5 sm:grid-cols-[1fr_auto_auto] sm:items-center"
    >
      <div className="min-w-0 break-words">
        <h3 id={idNombre} className="text-lg font-semibold">
          {servicio.nombre}
        </h3>
        <p className="mt-1 text-muted-foreground">{servicio.descripcion}</p>
      </div>
      <div className="text-right">
        <p className="text-lg font-semibold tabular-nums">{formatearPrecio(servicio.precio)}</p>
        <p className="text-sm text-muted-foreground">{servicio.duracionEnMinutos} min</p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onReservar(servicio.id)}
        // Empieza por el texto visible, para que quien usa control por voz pueda decir "Reservar".
        aria-label={`Reservar ${servicio.nombre}`}
        // scroll-mt: al llegar con el tabulador, que no quede bajo la cabecera y la barra de tipos.
        className="col-span-2 scroll-mt-36 justify-self-start sm:col-span-1"
      >
        Reservar
      </Button>
    </li>
  );
}

export default function Servicios() {
  const { secciones, loading, error } = useCatalogo();
  const navigate = useNavigate();
  const { hash } = useLocation();

  // Con un ancla en la dirección (/servicios#pestanas), el navegador la busca antes de que
  // lleguen los servicios y no la encuentra: se baja a ella cuando ya están pintados.
  useEffect(() => {
    if (loading || !hash) return;
    let ancla;
    try {
      ancla = decodeURIComponent(hash.slice(1));
    } catch {
      return; // Un ancla mal escrita ("#100%") no lleva a ningún tipo.
    }
    document.getElementById(ancla)?.scrollIntoView();
  }, [loading, hash]);

  // Sin sesión, ProtectedRoute lleva al login, que vuelve a esta reserva al entrar.
  const reservar = (servicioId) => navigate(`/reservar/${servicioId}`);

  const contenido = () => {
    if (loading) return <Cargando>Cargando los servicios…</Cargando>;
    if (error) return <EstadoError>{error}</EstadoError>;
    if (secciones.length === 0) {
      return (
        <EstadoVacio titulo="Todavía no hay servicios para reservar">
          Si quieres pedir cita, escríbenos o llámanos desde la página de contacto.
        </EstadoVacio>
      );
    }

    const anclas = anclasDe(secciones.map(({ tipo }) => tipo));
    return (
      <>
        {/* Fija bajo la cabecera (64 px). En el móvil se desplaza a los lados si no caben. */}
        <nav
          aria-label="Tipos de servicio"
          className="sticky top-16 z-10 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6"
        >
          <ul className="flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]">
            {secciones.map(({ tipo }) => (
              <li key={tipo.id} className="shrink-0">
                <a
                  href={`#${anclas.get(tipo.id)}`}
                  className="inline-flex h-9 items-center rounded-full border border-input px-4 text-sm font-semibold transition-colors hover:bg-accent"
                >
                  {tipo.nombre}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-10 space-y-16">
          {secciones.map(({ tipo, servicios }) => (
            // scroll-mt: que el título no quede bajo la cabecera y la barra de tipos al saltar a él.
            <section key={tipo.id} id={anclas.get(tipo.id)} aria-labelledby={`tipo_${tipo.id}`} className="scroll-mt-36">
              <h2 id={`tipo_${tipo.id}`} className="font-display text-3xl font-medium sm:text-4xl">
                {tipo.nombre}
              </h2>
              <ul className="mt-6 divide-y divide-border border-y border-border">
                {servicios.map((servicio) => (
                  <Servicio key={servicio.id} servicio={servicio} onReservar={reservar} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-10 sm:px-6 md:pt-16">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">Servicios y precios</h1>
      <p className="mb-8 mt-4 max-w-prose text-lg text-muted-foreground">
        Elige el tratamiento que quieras y reserva la hora que mejor te venga.
      </p>
      {contenido()}
    </div>
  );
}
