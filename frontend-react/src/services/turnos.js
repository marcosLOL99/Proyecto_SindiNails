// Turnos de trabajo de las trabajadoras, desde el panel.
import { apiClient } from "@/router/api";

export const listarTurnosDe = async (trabajadorId) =>
  (await apiClient.get(`/admin/trabajadores/${trabajadorId}/turnos`)).data;

// Rehace los turnos de una semana: { trabajadorId, fechaInicioSemana, horarios }.
export const guardarSemanaDeTurnos = async (semana) =>
  (await apiClient.post("/admin/turnos/batch", semana)).data;

export const borrarTurno = async (id) => {
  await apiClient.delete(`/admin/turnos/${id}`);
};
