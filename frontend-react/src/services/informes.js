import { apiClient } from "@/router/api";

// Los informes del panel (Fase 9): el informe de `desde` a `hasta` (las dos incluidas), con lo cobrado por día
// (`agrupar` = "DIA") o por mes ("MES").
export const obtenerInforme = async ({ desde, hasta, agrupar }) =>
  (await apiClient.get("/admin/informes", { params: { desde, hasta, agrupar } })).data;
