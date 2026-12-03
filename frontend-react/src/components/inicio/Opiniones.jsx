// Opiniones de clientas, tal como las escribieron.
const opiniones = [
  {
    nombre: "Claudia M",
    texto:
      "Es mi sitio preferido para hacerme las uñas y eso que he ido a muchísimos. Lucia es una profesional de diez, aunque todas lo hacen muy bien. Utilizan productos de calidad y no te estropean las uñas. No dudéis en venir aquí!",
  },
  {
    nombre: "Eva González",
    texto:
      "No es que sea 100% recomendable, es que es un 1000%! Sindi capta a la perfección la idea que tienes en la cabeza y la lleva a otro nivel. Gracias a ella, voy feliz con la mejor manicura y pedicura de novia que nunca soñé 😊",
  },
  {
    nombre: "nohelia ines flores baez",
    texto:
      "Estoy encantada, muy buena profesional, me gusta la puntualidad, los productos son de lo mejor, el trabajo impecable y el trato inmejorable super recomendable!!!",
  },
];

export default function Opiniones() {
  return (
    <section aria-labelledby="inicio-opiniones" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <h2 id="inicio-opiniones" className="font-display text-3xl font-medium sm:text-4xl">
        Lo que dicen nuestras clientas
      </h2>

      <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
        {opiniones.map(({ nombre, texto }) => (
          <figure key={nombre} className="flex flex-col border-t border-border pt-6">
            <blockquote className="flex-1 leading-relaxed">
              <p>“{texto}”</p>
            </blockquote>
            <figcaption className="mt-4 font-semibold capitalize">{nombre}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
