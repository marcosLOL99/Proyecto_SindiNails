import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';

const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) {
    return <div>Cargando...</div>;
  }

  // Sin sesión (o con la sesión caducada), al login; con sesión pero sin ser administradora, al inicio.
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return isAdmin ? children : <Navigate to="/" />;
};

export default AdminRoute;
