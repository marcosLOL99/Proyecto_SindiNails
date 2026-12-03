import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import Instagram from "@/components/inicio/Instagram";
import Opiniones from "@/components/inicio/Opiniones";
import { datosDelSalon } from "@/lib/datosDelSalon";
import { formatearPrecio } from "@/lib/formato";
import { useServiciosDeInicio } from "./useServiciosDeInicio";

import fotoPortada from "../../assets/imgCarrusel/imagen1.jpeg";
import fotoEstudio from "../../assets/imgCarrusel/imagen7.jpeg";

const contenedor = "mx-auto max-w-6xl px-4 sm:px-6";

const motivos = [
  {
    titulo: "Materiales de calidad",
    texto: "Productos de gama profesional para un acabado bonito que dura y no estropea tu uña.",
  },
  {
    titulo: "Diseños a tu medida",
    texto: "Desde un tono liso hasta un diseño a mano: nos cuentas la idea y la hacemos contigo.",
  },
  {
    titulo: "Higiene en cada cita",
    texto: "Esterilizamos el material para cada clienta. Tu salud va primero.",
  },
];

// La foto de portada en óvalo, rodeada por el trazo violeta que se dibuja al cargar la página
// y con un destello turquesa (DISENO.md). Es el único adorno de la página.
function FotoConTrazo() {
  return (
    <div className="relative mx-auto w-60 sm:w-72 lg:w-80">
      <img
        src={fotoPortada}
        alt="Manicura en granate con anillos dorados"
        width={900}
        height={1200}
        fetchPriority="high"
        className="aspect-[3/4] w-full rounded-[50%] object-cover object-[50%_55%]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 300 400"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -left-5 -top-3 h-[calc(100%+1.5rem)] w-[calc(100%+2.5rem)] overflow-visible"
      >
        <ellipse
          cx="150"
          cy="200"
          rx="148"
          ry="198"
          fill="none"
          pathLength="100"
          strokeDasharray="100"
          strokeWidth="1.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          transform="rotate(-6 150 200)"
          className="stroke-trazo animate-[trazo_1.8s_ease-out_both]"
        />
      </svg>
      <span aria-hidden="true" className="absolute -right-3 top-4 text-3xl leading-none text-destello sm:text-4xl">
        ✦
      </span>
    </div>
  );
}

function ListaDeTratamientos() {
  const { servicios, loading, error } = useServiciosDeInicio();

  if (loading) return <Cargando>Cargando los tratamientos…</Cargando>;
  if (error) return <EstadoError>{error}</EstadoError>;
  if (servicios.length === 0) {
    return (
      <EstadoVacio titulo="Pronto tendrás aquí nuestros tratamientos">
        Mientras tanto, puedes escribirnos o llamarnos desde la página de contacto.
      </EstadoVacio>
    );
  }

  return (
    <ul className="divide-y divide-border border-y border-border">
      {servicios.slice(0, 4).map((servicio) => (
        <li key={servicio.id} className="grid grid-cols-[1fr_auto] gap-x-6 py-5">
          <div className="min-w-0 break-words">
            <h3 className="text-lg font-semibold">{servicio.nombre}</h3>
            <p className="mt-1 text-muted-foreground">{servicio.descripcion}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums">{formatearPrecio(servicio.precio)}</p>
            <p className="text-sm text-muted-foreground">{servicio.duracionEnMinutos} min</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <>
      <section aria-labelledby="inicio-titulo" className={`${contenedor} pb-4 pt-10 md:pb-8 md:pt-20`}>
        <div className="grid items-center gap-14 md:grid-cols-[1.15fr_1fr] md:gap-10">
          <div>
            <h1
              id="inicio-titulo"
              className="text-balance font-display text-4xl font-medium leading-[1.08] sm:text-5xl lg:text-6xl"
            >
              Uñas cuidadas con calma y con detalle
            </h1>
            <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted-foreground">
              Manicura, pedicura y diseños hechos a mano en{" "}
              <span translate="no">Sindi Nails Beauty Studio</span>, en Gondomar.
              Elige tu tratamiento y reserva la hora que mejor te venga.
            </p>
            <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
              <Link to="/servicios">Reservar cita</Link>
            </Button>
          </div>
          <FotoConTrazo />
        </div>
      </section>

      <section aria-labelledby="inicio-tratamientos" className={`${contenedor} py-16 md:py-24`}>
        <div className="grid gap-8 md:grid-cols-[1fr_2fr] md:gap-16">
          <div>
            <h2 id="inicio-tratamientos" className="font-display text-3xl font-medium sm:text-4xl">
              Nuestros tratamientos
            </h2>
            <p className="mt-3 text-muted-foreground">
              Los más pedidos. En la página de servicios tienes todos, con su precio y su duración.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/servicios">Ver todos los servicios</Link>
            </Button>
          </div>
          <ListaDeTratamientos />
        </div>
      </section>

      <section aria-labelledby="inicio-como-trabajamos" className="bg-muted">
        <div className={`${contenedor} py-16 md:py-24`}>
          <h2 id="inicio-como-trabajamos" className="font-display text-3xl font-medium sm:text-4xl">
            Cómo trabajamos
          </h2>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {motivos.map(({ titulo, texto }) => (
              <li key={titulo} className="border-t border-input/40 pt-5">
                <h3 className="text-lg font-bold">{titulo}</h3>
                <p className="mt-2 text-muted-foreground">{texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Opiniones />

      <Instagram />

      <section aria-labelledby="inicio-visitanos" className="bg-secondary">
        <div className={`${contenedor} grid items-center gap-10 py-16 md:grid-cols-2 md:gap-16 md:py-24`}>
          <img
            src={fotoEstudio}
            alt="El estudio por dentro: la mesa de manicura y las sillas de la sala de espera"
            width={640}
            height={427}
            loading="lazy"
            decoding="async"
            className="w-full rounded-lg object-cover"
          />
          <div>
            <h2 id="inicio-visitanos" className="font-display text-3xl font-medium sm:text-4xl">
              Te esperamos en Gondomar
            </h2>
            <p className="mt-3 text-lg">{datosDelSalon.direccion}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/servicios">Reservar cita</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/contacto">Cómo llegar</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
