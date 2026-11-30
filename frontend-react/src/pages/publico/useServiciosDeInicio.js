import { useEffect, useState } from "react";

import { listarServicios } from "@/services/servicios";

// Los servicios que enseña la página de inicio, con su estado de carga y de error.
export function useServiciosDeInicio() {
  const [servicios, setServicios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    listarServicios()
      .then((datos) => {
        // Acepta una lista o una respuesta paginada ({ content: [...] }).
        if (Array.isArray(datos)) {
          setServicios(datos);
        } else if (datos && Array.isArray(datos.content)) {
          setServicios(datos.content);
        } else {
          console.error("La respuesta de la API para servicios no es un array:", datos);
          setError("El formato de los datos de servicios es incorrecto.");
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Hubo un error al obtener los servicios:", err);
        setError("No se pudieron cargar los servicios. ¿El backend está funcionando?");
        setLoading(false);
      });
  }, []);

  return { servicios, loading, error };
}
