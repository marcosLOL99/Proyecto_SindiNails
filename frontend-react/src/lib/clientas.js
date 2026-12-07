// Las clientas en el panel, sin React: buscarlas y el largo de sus notas internas.

// Como en el backend (ClientaAdminDto).
export const MAXIMO_DE_NOTAS = 2000;

// Sin tildes y en minúsculas: "Rocío" → "rocio".
export const normalizar = (texto) =>
  (texto ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const sinEspacios = (texto) => (texto ?? "").replace(/\s/g, "");

// Si la clienta coincide con lo buscado: en su nombre completo y su email (sin tildes ni mayúsculas) o en su
// teléfono (sin contar los espacios: "600 111" encuentra "600111222"). Sin texto, coinciden todas.
export function coincideConLaBusqueda(clienta, texto) {
  const buscado = normalizar(texto.trim());
  if (!buscado) {
    return true;
  }
  const nombreCompleto = normalizar([clienta.nombre, clienta.apellidos].filter(Boolean).join(" "));
  return (
    nombreCompleto.includes(buscado) ||
    normalizar(clienta.email).includes(buscado) ||
    sinEspacios(clienta.telefono).includes(sinEspacios(buscado))
  );
}
