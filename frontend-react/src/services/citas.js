// Citas: la reserva y las citas de la clienta, y su gestión desde el panel.
import { apiClient } from "@/router/api";

export const diasNoDisponibles = async ({ trabajadorId, servicioId, anio, mes }) =>
  (await apiClient.get("/citas/dias-no-disponibles", { params: { trabajadorId, servicioId, anio, mes } }))
    .data;

// Horas de inicio libres ("HH:mm") de una trabajadora para un servicio en un día (yyyy-MM-dd).
export const huecosLibres = async ({ trabajadorId, servicioId, fecha }) =>
  (await apiClient.get("/citas/disponibilidad", { params: { trabajadorId, servicioId, fecha } })).data;

// Para mover una cita desde el panel: las mismas horas, pero sin contar la propia cita como ocupada.
export const horasParaMover = async ({ citaId, trabajadorId, servicioId, fecha }) =>
  (await apiClient.get(`/admin/citas/${citaId}/horas-libres`, { params: { trabajadorId, servicioId, fecha } }))
    .data;

export const reservarCita = async (datos) => (await apiClient.post("/citas", datos)).data;

export const listarMisCitas = async () => (await apiClient.get("/citas/mis-citas")).data;

export const cancelarMiCita = async (id) => {
  await apiClient.patch(`/citas/${id}/cancelar`);
};

export const listarCitas = async () => (await apiClient.get("/admin/citas")).data;

export const crearCita = async (datos) => (await apiClient.post("/admin/citas", datos)).data;

export const actualizarCita = async (id, datos) =>
  (await apiClient.put(`/admin/citas/${id}`, datos)).data;

// El salón cancela (sin la regla de las 12 horas): la cita queda en el historial.
export const cancelarCitaDelSalon = async (id) =>
  (await apiClient.patch(`/admin/citas/${id}/cancelar`)).data;

// Cobrar una cita ({ importe, metodoPago }) y anular el cobro si fue un error: la cita vuelve a estar sin cobrar.
export const cobrarCita = async (id, cobro) => (await apiClient.post(`/admin/citas/${id}/cobro`, cobro)).data;

export const anularCobro = async (id) => (await apiClient.delete(`/admin/citas/${id}/cobro`)).data;

// La clienta no vino (solo cuando la cita ya ha empezado), y deshacerlo si fue un error.
export const marcarNoVino = async (id) => (await apiClient.patch(`/admin/citas/${id}/no-presentada`)).data;

export const deshacerNoVino = async (id) => (await apiClient.delete(`/admin/citas/${id}/no-presentada`)).data;

export const borrarCita = async (id) => {
  await apiClient.delete(`/admin/citas/${id}`);
};

export const citasDeLaSemana = async () => (await apiClient.get("/admin/stats/citas-semanales")).data;
