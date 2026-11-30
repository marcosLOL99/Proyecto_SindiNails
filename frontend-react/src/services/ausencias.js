// Periodos no disponibles: ausencias de una trabajadora y festivos de todo el salón.
import { apiClient } from "@/router/api";

export const listarAusenciasDe = async (trabajadorId) =>
  (await apiClient.get(`/admin/bloqueos/trabajador/${trabajadorId}`)).data;

export const listarFestivos = async () => (await apiClient.get("/admin/bloqueos/globales")).data;

export const crearAusencia = async (datos) => (await apiClient.post("/admin/bloqueos", datos)).data;

export const borrarAusencia = async (id) => {
  await apiClient.delete(`/admin/bloqueos/${id}`);
};
