// Los avisos del resumen del panel: citas de días anteriores sin cerrar y trabajadoras sin horario habitual.
import { apiClient } from "@/router/api";

export const obtenerAvisos = async () => (await apiClient.get("/admin/avisos")).data;
