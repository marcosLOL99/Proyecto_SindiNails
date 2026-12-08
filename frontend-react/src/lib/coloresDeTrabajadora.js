// La paleta de colores de las trabajadoras, en el orden del backend (ColorDeTrabajadora). Solo para puntos y
// bordes, nunca para texto (tokens --trabajadora-* en index.css; contraste fijado en tokens.test.js).
// Las clases van escritas enteras para que Tailwind las genere.
export const COLORES_DE_TRABAJADORA = [
  { clave: "ROSA", nombre: "Rosa", fondo: "bg-trabajadora-rosa", borde: "border-l-trabajadora-rosa" },
  { clave: "CORAL", nombre: "Coral", fondo: "bg-trabajadora-coral", borde: "border-l-trabajadora-coral" },
  { clave: "MOSTAZA", nombre: "Mostaza", fondo: "bg-trabajadora-mostaza", borde: "border-l-trabajadora-mostaza" },
  { clave: "OLIVA", nombre: "Oliva", fondo: "bg-trabajadora-oliva", borde: "border-l-trabajadora-oliva" },
  { clave: "SALVIA", nombre: "Salvia", fondo: "bg-trabajadora-salvia", borde: "border-l-trabajadora-salvia" },
  { clave: "AGUA", nombre: "Agua", fondo: "bg-trabajadora-agua", borde: "border-l-trabajadora-agua" },
  { clave: "LAVANDA", nombre: "Lavanda", fondo: "bg-trabajadora-lavanda", borde: "border-l-trabajadora-lavanda" },
  { clave: "CIRUELA", nombre: "Ciruela", fondo: "bg-trabajadora-ciruela", borde: "border-l-trabajadora-ciruela" },
];

// El color de una trabajadora; si no tiene (o no se conoce), el primero.
export const colorDe = (trabajadora) =>
  COLORES_DE_TRABAJADORA.find((c) => c.clave === trabajadora?.color) ?? COLORES_DE_TRABAJADORA[0];
