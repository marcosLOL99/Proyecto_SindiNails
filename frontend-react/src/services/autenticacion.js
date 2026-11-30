// Sesión y perfil de la usuaria que ha iniciado sesión.
import { apiClient } from "@/router/api";

export const iniciarSesion = async (email, password) =>
  (await apiClient.post("/auth/login", { email, password })).data;

export const registrarse = async (datos) => (await apiClient.post("/auth/register", datos)).data;

export const obtenerMiPerfil = async () => (await apiClient.get("/users/me")).data;

export const actualizarMiPerfil = async (datos) => (await apiClient.put("/users/me", datos)).data;
