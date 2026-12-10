// Trabajadoras: las que se pueden reservar (público) y su gestión desde el panel.
import { apiClient } from "@/router/api";

// Con un servicio, solo las que lo hacen (Fase 9).
export const listarTrabajadorasActivas = async (servicioId) =>
  (await apiClient.get("/trabajadores", { params: { servicioId } })).data;

export const listarTrabajadoras = async () => (await apiClient.get("/admin/trabajadores")).data;

export const crearTrabajadora = async (datos) =>
  (await apiClient.post("/admin/trabajadores", datos)).data;

export const actualizarTrabajadora = async (id, datos) =>
  (await apiClient.put(`/admin/trabajadores/${id}`, datos)).data;

