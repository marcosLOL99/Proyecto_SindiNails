import { apiClient } from "@/router/api";

// El horario habitual de cada trabajadora y sus días (Fase 9).

export const obtenerHorario = async (trabajadorId) =>
  (await apiClient.get(`/admin/trabajadores/${trabajadorId}/horario`)).data;

// Sustituye el horario ({ tramos: [{ dia, horaInicio, horaFin }] }) y rehace sus turnos, salvo los días cambiados a mano.
export const guardarHorario = async (trabajadorId, horario) =>
  (await apiClient.put(`/admin/trabajadores/${trabajadorId}/horario`, horario)).data;

// Sus días entre dos fechas (las dos incluidas): [{ fecha, tramos, cambiado }].
export const listarDias = async (trabajadorId, desde, hasta) =>
  (await apiClient.get(`/admin/trabajadores/${trabajadorId}/dias`, { params: { desde, hasta } })).data;

// Cambia un día a mano (sin tramos: ese día no trabaja).
export const cambiarDia = async (trabajadorId, fecha, tramos) =>
  (await apiClient.put(`/admin/trabajadores/${trabajadorId}/dias/${fecha}`, { tramos })).data;

export const volverAlHorarioHabitual = async (trabajadorId, fecha) =>
  (await apiClient.delete(`/admin/trabajadores/${trabajadorId}/dias/${fecha}`)).data;
