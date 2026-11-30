import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { setupInterceptors } from '../router/api.js';
import { actualizarMiPerfil, iniciarSesion, obtenerMiPerfil, registrarse } from '@/services/autenticacion';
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
        const usuaria = await obtenerMiPerfil();
        setUser(usuaria);
        setIsAdmin(usuaria.role === 'ADMIN');
        setIsAuthenticated(true);
      } catch (error) {
        // Un 401 ya lo gestiona el interceptor; con otros errores la sesión se mantiene.
        console.error("No se pudo cargar la usuaria de la sesión", error);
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
    const { token } = await iniciarSesion(email, password);
    processToken(token);
    await fetchUser();
  };

  const register = async (nombre, apellidos, email, telefono, password) => {
    const { token } = await registrarse({ nombre, apellidos, email, telefono, password });
    processToken(token);
    await fetchUser();
  };

  const updateUser = async (userData) => {
    setUser(await actualizarMiPerfil(userData));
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