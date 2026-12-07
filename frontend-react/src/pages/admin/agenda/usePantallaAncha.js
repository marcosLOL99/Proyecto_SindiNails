import { useSyncExternalStore } from "react";

// Tablet u ordenador (desde 768 px, el `md` de Tailwind): la agenda pinta varias columnas a la vez.
const CONSULTA = "(min-width: 768px)";

const suscribirse = (avisar) => {
  const medio = window.matchMedia(CONSULTA);
  medio.addEventListener("change", avisar);
  return () => medio.removeEventListener("change", avisar);
};

export const usePantallaAncha = () => useSyncExternalStore(suscribirse, () => window.matchMedia(CONSULTA).matches);
