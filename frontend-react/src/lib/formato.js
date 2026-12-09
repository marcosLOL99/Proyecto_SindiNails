// Formatos de la web en español de España.

// Precio en euros: "20 €" si es entero y "35,50 €" si lleva céntimos.
export function formatearPrecio(precio) {
  const decimales = Number.isInteger(precio) ? 0 : 2;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(precio);
}

// Lo cobrado, siempre con dos decimales, como en un ticket: "20,00 €", "1.234,50 €". En español, Intl no separa
// los miles de las cifras de cuatro dígitos ("1234,50 €"): en una caja se separan siempre.
export function formatearImporte(importe) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: "always",
  }).format(importe);
}

// Una proporción (de 0 a 1) en tanto por ciento, sin decimales: "70 %".
export function formatearPorcentaje(proporcion) {
  return new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 0 }).format(proporcion);
}
