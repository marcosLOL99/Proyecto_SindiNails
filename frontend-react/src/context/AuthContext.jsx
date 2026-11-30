import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { apiClient, setupInterceptors } from '../router/api.js';
import { jwtDecode } from 'jwt-decode';
import { toast } from 'sonner';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'));
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const processToken = useCallback((jwtToken) => {
    if (jwtToken) {
      localStorage.setItem('token', jwtToken);
      setToken(jwtToken);
      const decodedToken = jwtDecode(jwtToken);
      setIsAdmin(decodedToken.role === 'ADMIN');
      setIsAuthenticated(true);
    }
  }, []);

  const fetchUser = useCallback(async () => {
    if (localStorage.getItem('token')) {
      try {
        const response = await apiClient.get('/users/me');
        setUser(response.data);
        setIsAdmin(response.data.role === 'ADMIN');
        setIsAuthenticated(true);
      } catch (error) {
        console.error("Error fetching user, logging out", error);
      }
    }
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    setIsAdmin(false);
  }, []);

  // Se queda en la página: si es privada, ProtectedRoute ya lleva al login. Solo el primer
  // 401 avisa (con varias peticiones a la vez, las demás encuentran la sesión ya cerrada).
  const cerrarSesionCaducada = useCallback(() => {
    if (!localStorage.getItem('token')) {
      return;
    }
    logout();
    toast.warning('Tu sesión ha caducado. Inicia sesión de nuevo.');
  }, [logout]);

  // Antes que la carga inicial de /users/me: axios fija los interceptores al enviar la
  // petición, así que un token caducado al arrancar también tiene que pasar por aquí.
  useEffect(() => setupInterceptors(cerrarSesionCaducada), [cerrarSesionCaducada]);

  useEffect(() => {
    const tokenFromStorage = localStorage.getItem('token');
    if (tokenFromStorage) {
      processToken(tokenFromStorage);
    }
    fetchUser();
  }, [fetchUser, processToken]);

  const login = async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    processToken(response.data.token);
    await fetchUser();
    return response;
  };

  const register = async (nombre, apellidos, email, telefono, password) => {
    const response = await apiClient.post('/auth/register', { nombre, apellidos, email, telefono, password });
    processToken(response.data.token);
    await fetchUser();
    return response;
  };

  const updateUser = async (userData) => {
    const response = await apiClient.put('/users/me', userData);
    setUser(response.data);
  };


  const value = {
    token,
    user,
    isAuthenticated,
    isAdmin,
    loading,
    login,
    register,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
};