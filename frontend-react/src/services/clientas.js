// Clientas, desde el panel (se dan de alta ellas mismas al registrarse).
import { apiClient } from "@/router/api";

export const listarClientas = async () => (await apiClient.get("/admin/clientes")).data;

export const actualizarClienta = async (id, datos) =>
  (await apiClient.put(`/admin/clientes/${id}`, datos)).data;

export const borrarClienta = async (id) => {
  await apiClient.delete(`/admin/clientes/${id}`);
};
