import { datosDelSalon } from "@/lib/datosDelSalon";
import logo from "../assets/SindiNailsLogoSinFondo.PNG";

const { direccion, telefono, email, horario } = datosDelSalon;

// Fondo de tinta: deja usar el logo real, que tiene las líneas en blanco (DISENO.md).
// Sobre la tinta, el foco se ve en turquesa (el violeta del anillo no contrasta).
export default function Pie() {
  return (
    <footer className="bg-foreground text-background [&_a:focus-visible]:outline-destello">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto_auto] md:gap-16">
        {/* El PNG es cuadrado con mucho margen: object-cover recorta el margen y deja el logo horizontal. */}
        <img
          src={logo}
          alt="Sindi Nails Beauty Studio"
          width={208}
          height={96}
          loading="lazy"
          className="h-24 w-52 object-cover"
        />

        <section aria-labelledby="pie-visitanos">
          <h2 id="pie-visitanos" className="mb-3 font-bold">
            Visítanos
          </h2>
          <address className="space-y-1 not-italic text-secondary">
            <p>{direccion}</p>
            <p>
              <a href={telefono.enlace} className="rounded-sm underline-offset-4 hover:underline">
                {telefono.texto}
              </a>
            </p>
            <p>
              <a href={`mailto:${email}`} className="rounded-sm underline-offset-4 hover:underline">
                {email}
              </a>
            </p>
          </address>
        </section>

        <section aria-labelledby="pie-horario">
          <h2 id="pie-horario" className="mb-3 font-bold">
            Horario
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-secondary">
            {horario.map(({ dias, horas }) => (
              <div key={dias} className="contents">
                <dt>{dias}</dt>
                <dd>{horas}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </footer>
  );
}
