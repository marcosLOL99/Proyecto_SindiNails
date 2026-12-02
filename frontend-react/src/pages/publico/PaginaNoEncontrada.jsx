import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function PaginaNoEncontrada() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <span aria-hidden="true" className="text-3xl leading-none text-destello">
        ✦
      </span>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        No encontramos esta página
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Puede que la dirección esté mal escrita o que la página ya no exista.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link to="/">Ir al inicio</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/servicios">Ver servicios</Link>
        </Button>
      </div>
    </section>
  );
}
