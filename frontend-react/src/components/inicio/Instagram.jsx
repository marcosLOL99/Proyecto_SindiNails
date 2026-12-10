import { Button } from "@/components/ui/button";
import { datosDelSalon } from "@/lib/datosDelSalon";

// PENDIENTE: son fotos de prueba (las que ya tenía la web). Cambiarlas por las que se elijan
// del Instagram del salón: basta con poner los archivos nuevos en assets y cambiar esta lista.
import foto1 from "../../assets/imgCarrusel/imagen2.webp";
import foto2 from "../../assets/imgCarrusel/imagen3.webp";
import foto3 from "../../assets/imgServicio/servicio4.webp";
import foto4 from "../../assets/imgCarrusel/imagen4.webp";
import foto5 from "../../assets/imgServicio/servicio3.webp";
import foto6 from "../../assets/imgCarrusel/imagen5.webp";

const fotos = [
  { src: foto1, alt: "Uñas cortas en rojo con anillos dorados" },
  { src: foto2, alt: "Uñas almendradas en azul grisáceo" },
  { src: foto3, alt: "Uñas largas en rojo con dos uñas de corazones" },
  { src: foto4, alt: "Uñas largas en rosa nude con láminas doradas y rosas" },
  { src: foto5, alt: "Francesa con la punta en rosa flúor" },
  { src: foto6, alt: "Uñas largas en rosa palo con una uña de efecto nácar" },
];

export default function Instagram() {
  return (
    <section aria-labelledby="inicio-instagram" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="inicio-instagram" className="font-display text-3xl font-medium sm:text-4xl">
            Lo último en Instagram
          </h2>
          <p className="mt-2 text-muted-foreground">Algunos de nuestros trabajos más recientes.</p>
        </div>
        <Button asChild variant="outline" className="self-start sm:self-auto">
          <a href={datosDelSalon.instagram}>Ver más en Instagram</a>
        </Button>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
        {fotos.map(({ src, alt }) => (
          <li key={src}>
            <img
              src={src}
              alt={alt}
              loading="lazy"
              decoding="async"
              width={600}
              height={600}
              className="aspect-square w-full rounded-md object-cover"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
