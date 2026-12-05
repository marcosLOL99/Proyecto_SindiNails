import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';

const ProtectedRoute = () => {
  const { isAuthenticated } = useAuth();
  const { pathname, search, hash } = useLocation();

  if (!isAuthenticated) {
    // El login (y el registro, si se pasa a él) vuelve a esta página al entrar.
    return <Navigate to="/login" replace state={{ desde: pathname + search + hash }} />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
