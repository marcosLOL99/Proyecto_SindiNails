import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api'
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Registra el interceptor de sesión caducada y devuelve la función que lo retira.
// Un 401 (salvo el del propio login) significa que el token ya no vale.
export const setupInterceptors = (alCaducarLaSesion) => {
  const id = apiClient.interceptors.response.use(
    (response) => {
      return response;
    },
    (error) => {
      if (error.response && error.response.status === 401 && error.config.url !== '/auth/login') {
        alCaducarLaSesion();
      }

      return Promise.reject(error);
    }
  );
  return () => apiClient.interceptors.response.eject(id);
};