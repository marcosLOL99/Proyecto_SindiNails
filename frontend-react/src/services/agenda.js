// La agenda del panel: trabajadoras, turnos, ausencias, cierres y citas de unos días (yyyy-MM-dd, los dos incluidos).
import { apiClient } from "@/router/api";

export const cargarAgenda = async ({ desde, hasta }) =>
  (await apiClient.get("/admin/agenda", { params: { desde, hasta } })).data;
