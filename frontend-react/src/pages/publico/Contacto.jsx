import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { datosDelSalon } from "@/lib/datosDelSalon";

import fotoEstudio from "../../assets/imgCarrusel/imagen7.webp";

const { direccion, telefono, email, instagram, horario, mapa } = datosDelSalon;

const enlace = "rounded-sm font-semibold text-primary underline-offset-4 hover:underline";

// El mapa de Google (con sus cookies y scripts) solo se carga si la clienta lo pide.
// Hasta entonces se ve la foto del estudio. Al cargarlo, el foco pasa al mapa: el botón
// que lo tenía desaparece.
function Mapa() {
  const [visible, setVisible] = useState(false);
  const marco = useRef(null);

  useEffect(() => {
    if (visible) marco.current?.focus();
  }, [visible]);

  if (visible) {
    return (
      <iframe
        ref={marco}
        src={mapa.incrustado}
        title="Mapa de Sindi Nails en Gondomar"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="aspect-[4/3] w-full self-start rounded-lg border border-border"
      />
    );
  }

  return (
    // self-start: la celda de la rejilla es más alta que la foto y el botón quedaría fuera de ella.
    <div className="relative self-start">
      <img
        src={fotoEstudio}
        alt="El estudio por dentro: la mesa de manicura y las sillas de la sala de espera"
        width={640}
        height={480}
        loading="lazy"
        decoding="async"
        className="aspect-[4/3] w-full rounded-lg object-cover"
      />
      <Button onClick={() => setVisible(true)} className="absolute bottom-4 left-4">
        Ver el mapa
      </Button>
    </div>
  );
}

export default function Contacto() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 md:pt-16">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">Contacto</h1>
      <p className="mt-4 max-w-prose text-lg text-muted-foreground">
        Llámanos, escríbenos o ven a vernos a Gondomar.
      </p>

      <div className="mt-10 grid gap-12 md:grid-cols-[1fr_1.2fr] md:gap-16">
        <div className="space-y-10">
          <section aria-labelledby="contacto-donde">
            <h2 id="contacto-donde" className="text-lg font-bold">
              Dónde estamos
            </h2>
            <address className="mt-2 space-y-3 not-italic">
              <p>{direccion}</p>
              <p>
                <a href={mapa.comoLlegar} className={enlace}>
                  Cómo llegar
                </a>
              </p>
            </address>
          </section>

          <section aria-labelledby="contacto-hablamos">
            <h2 id="contacto-hablamos" className="text-lg font-bold">
              Hablamos
            </h2>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="text-muted-foreground">Teléfono</dt>
              <dd>
                <a href={telefono.enlace} className={enlace}>
                  {telefono.texto}
                </a>
              </dd>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="min-w-0 break-words">
                <a href={`mailto:${email}`} className={enlace}>
                  {email}
                </a>
              </dd>
              <dt className="text-muted-foreground">Redes</dt>
              <dd>
                <a href={instagram} className={enlace}>
                  Instagram
                </a>
              </dd>
            </dl>
          </section>

          <section aria-labelledby="contacto-horario">
            <h2 id="contacto-horario" className="text-lg font-bold">
              Horario
            </h2>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              {horario.map(({ dias, horas }) => (
                <div key={dias} className="contents">
                  <dt className="text-muted-foreground">{dias}</dt>
                  <dd className="tabular-nums">{horas}</dd>
                </div>
              ))}
            </dl>
          </section>

          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link to="/servicios">Reservar cita</Link>
          </Button>
        </div>

        <Mapa />
      </div>
    </div>
  );
}
