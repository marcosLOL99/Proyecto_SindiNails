import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

// Si el archivo de una página no se puede descargar (cada página se descarga al visitarla: ver
// router/AppRouter.jsx), sin conexión o porque la web ha cambiado y ya no existe.
export default function ErrorAlCargarLaPagina() {
  const { pathname, search } = useLocation();

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <span aria-hidden="true" className="text-3xl leading-none text-destello">
        ✦
      </span>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        No se ha podido cargar la página
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Comprueba tu conexión a internet y vuelve a intentarlo.
      </p>
      <div className="mt-8">
        <Button asChild size="lg">
          {/* Un enlace normal (no <Link>): vuelve a cargar la web entera, también la página que faltaba. */}
          <a href={pathname + search}>Volver a intentarlo</a>
        </Button>
      </div>
    </section>
  );
}
