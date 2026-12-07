// Las clientas en el panel, sin React.

// Sin tildes y en minúsculas: "Rocío" → "rocio".
export const normalizar = (texto) =>
  (texto ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
