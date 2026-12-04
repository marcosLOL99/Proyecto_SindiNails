// Lo común del login y el registro: título, explicación, el aviso si se llega desde una
// reserva, el formulario y, en escritorio, una foto en óvalo (sin el trazo, que es de la portada).
// En el móvil la foto no se pinta ni se descarga (loading="lazy" con display: none).
export default function PaginaDeAcceso({ titulo, intro, desde, foto, altFoto, children }) {
  const vieneDeReserva = desde?.startsWith("/reservar/");

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-16 px-4 pb-20 pt-10 sm:px-6 md:grid-cols-[minmax(0,28rem)_1fr] md:pt-16">
      <div>
        <h1 className="font-display text-4xl font-medium sm:text-5xl">{titulo}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{intro}</p>
        {vieneDeReserva && (
          <p className="mt-6 rounded-lg bg-secondary px-4 py-3">
            Para reservar, inicia sesión o crea tu cuenta. Después vuelves a tu reserva.
          </p>
        )}
        <div className="mt-8">{children}</div>
      </div>
      <img
        src={foto}
        alt={altFoto}
        width={900}
        height={1200}
        loading="lazy"
        decoding="async"
        className="hidden aspect-[3/4] w-full max-w-sm justify-self-center rounded-[50%] object-cover md:block"
      />
    </div>
  );
}
