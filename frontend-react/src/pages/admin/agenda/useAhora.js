import { useEffect, useState } from "react";

// La hora actual, al minuto: mueve la línea de "ahora" y deja de ofrecer los huecos que van pasando.
export function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}
