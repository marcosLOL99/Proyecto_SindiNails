// Trabajadoras: las que se pueden reservar (público) y su gestión desde el panel.
import { apiClient } from "@/router/api";

export const listarTrabajadorasActivas = async () => (await apiClient.get("/trabajadores")).data;

export const listarTrabajadoras = async () => (await apiClient.get("/admin/trabajadores")).data;

export const crearTrabajadora = async (datos) =>
  (await apiClient.post("/admin/trabajadores", datos)).data;

export const actualizarTrabajadora = async (id, datos) =>
  (await apiClient.put(`/admin/trabajadores/${id}`, datos)).data;

// El backend no la borra: la deja inactiva.
export const desactivarTrabajadora = async (id) => {
  await apiClient.delete(`/admin/trabajadores/${id}`);
};
