// Catálogo de servicios y sus tipos (público) y su gestión desde el panel.
import { apiClient } from "@/router/api";

export const listarServicios = async () => (await apiClient.get("/servicios")).data;

export const obtenerServicio = async (id) => (await apiClient.get(`/servicios/${id}`)).data;

export const listarTiposDeServicio = async () => (await apiClient.get("/tiposervicios")).data;

export const crearServicio = async (datos) => (await apiClient.post("/admin/servicios", datos)).data;

export const actualizarServicio = async (id, datos) =>
  (await apiClient.put(`/admin/servicios/${id}`, datos)).data;

export const borrarServicio = async (id) => {
  await apiClient.delete(`/admin/servicios/${id}`);
};
