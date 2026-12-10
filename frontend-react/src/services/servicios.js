// Catálogo de servicios y sus tipos (público) y su gestión desde el panel.
import { apiClient } from "@/router/api";

export const listarServicios = async () => (await apiClient.get("/servicios")).data;

export const obtenerServicio = async (id) => (await apiClient.get(`/servicios/${id}`)).data;

export const listarTiposDeServicio = async () => (await apiClient.get("/tiposervicios")).data;

// El catálogo del panel: también los servicios ocultos a las clientas (con `oculto`), en su orden.
export const listarServiciosDelPanel = async () => (await apiClient.get("/admin/servicios")).data;

export const crearServicio = async (datos) => (await apiClient.post("/admin/servicios", datos)).data;

export const actualizarServicio = async (id, datos) =>
  (await apiClient.put(`/admin/servicios/${id}`, datos)).data;

export const borrarServicio = async (id) => {
  await apiClient.delete(`/admin/servicios/${id}`);
};

// Categorías (tipos de servicio) del panel. Se leen con listarTiposDeServicio, en su orden.
export const crearCategoria = async (datos) => (await apiClient.post("/admin/tiposervicios", datos)).data;

export const renombrarCategoria = async (id, datos) => (await apiClient.put(`/admin/tiposervicios/${id}`, datos)).data;

export const borrarCategoria = async (id) => {
  await apiClient.delete(`/admin/tiposervicios/${id}`);
};

// El orden nuevo: los ids de todas las categorías, o de todos los servicios de una (también los ocultos).
export const ordenarCategorias = async (ids) => (await apiClient.put("/admin/tiposervicios/orden", ids)).data;

export const ordenarServiciosDe = async (categoriaId, ids) =>
  (await apiClient.put(`/admin/tiposervicios/${categoriaId}/servicios/orden`, ids)).data;
