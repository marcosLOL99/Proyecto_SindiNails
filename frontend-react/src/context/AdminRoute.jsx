import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';
import { Cargando } from '@/components/estados/Estados';

const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { pathname, search, hash } = useLocation();

  if (loading) {
    return <Cargando>Comprobando tu sesión…</Cargando>;
  }

  // Sin sesión (o con la sesión caducada), al login, que vuelve a esta página al entrar
  // (como ProtectedRoute); con sesión pero sin ser administradora, al inicio.
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ desde: pathname + search + hash }} />;
  }
  return isAdmin ? children : <Navigate to="/" />;
};

export default AdminRoute;
