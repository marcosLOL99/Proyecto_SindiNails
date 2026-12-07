// La caja de un día (yyyy-MM-dd) del panel: { cobros, totalesPorMetodo, total, porCobrar }.
import { apiClient } from "@/router/api";

export const cargarCaja = async (dia) => (await apiClient.get("/admin/caja", { params: { dia } })).data;
