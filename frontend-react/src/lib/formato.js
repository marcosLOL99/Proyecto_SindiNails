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
