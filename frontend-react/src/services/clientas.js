// Clientas, desde el panel: las que se registran en la web y las que da de alta el salón (sin cuenta).
import { apiClient } from "@/router/api";

export const listarClientas = async () => (await apiClient.get("/admin/clientes")).data;

export const crearClienta = async (datos) => (await apiClient.post("/admin/clientes", datos)).data;

export const actualizarClienta = async (id, datos) =>
  (await apiClient.put(`/admin/clientes/${id}`, datos)).data;

export const borrarClienta = async (id) => {
  await apiClient.delete(`/admin/clientes/${id}`);
};

// La ficha de una clienta: { clienta, gastado, visitas, noVino, canceladas, citas } (citas de la más nueva a la
// más antigua).
export const fichaDeClienta = async (id) => (await apiClient.get(`/admin/clientes/${id}/ficha`)).data;
