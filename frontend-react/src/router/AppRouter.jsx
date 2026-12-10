import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import App from '../App.jsx';
import Home from '../pages/publico/Home.jsx';
import PaginaNoEncontrada from '../pages/publico/PaginaNoEncontrada.jsx';
import ErrorAlCargarLaPagina from '../pages/publico/ErrorAlCargarLaPagina.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminRoute from '../context/AdminRoute.jsx';

// Cada página se descarga al visitarla (la portada va con la aplicación: es la primera que se ve).
// Así una clienta no descarga el panel de administración, y el panel solo se descarga si AdminRoute
// deja pasar. Mientras llega, el <Suspense> de App.jsx (o el de AdminLayout.jsx) enseña "Cargando…".
const Servicios = lazy(() => import('../pages/publico/Servicios.jsx'));
const Contacto = lazy(() => import('../pages/publico/Contacto.jsx'));
const Login = lazy(() => import('../pages/publico/Login.jsx'));
const Registro = lazy(() => import('../pages/publico/Registro.jsx'));
const Dashboard = lazy(() => import('../pages/cliente/Dashboard.jsx'));
const ReservarCita = lazy(() => import('../pages/cliente/ReservarCita.jsx'));
const AdminLayout = lazy(() => import('../pages/admin/AdminLayout.jsx'));
const AdminResumen = lazy(() => import('../pages/admin/resumen/AdminResumen.jsx'));
const AdminAgenda = lazy(() => import('../pages/admin/agenda/AdminAgenda.jsx'));
const AdminCaja = lazy(() => import('../pages/admin/caja/AdminCaja.jsx'));
const AdminServicios = lazy(() => import('../pages/admin/servicios/AdminServicios.jsx'));
const AdminAusencias = lazy(() => import('../pages/admin/ausencias/AdminAusencias.jsx'));
const AdminEquipo = lazy(() => import('../pages/admin/equipo/AdminEquipo.jsx'));
const AdminClientas = lazy(() => import('../pages/admin/clientas/AdminClientas.jsx'));
const FichaDeClienta = lazy(() => import('../pages/admin/clientas/FichaDeClienta.jsx'));
const AdminHorarios = lazy(() => import('../pages/admin/horarios/AdminHorarios.jsx'));
const AdminInformes = lazy(() => import('../pages/admin/informes/AdminInformes.jsx'));

export const rutas = [
  {
    path: '/',
    element: <App />,
    children: [
      {
        // Si una página no se puede descargar, lo dice dentro de la web (con la cabecera y el pie),
        // en vez de la pantalla de error de React Router.
        errorElement: <ErrorAlCargarLaPagina />,
        children: [
          { index: true, element: <Home /> },
          { path: 'servicios', element: <Servicios /> },
          { path: 'contacto', element: <Contacto /> },
          { path: 'login', element: <Login /> },
          { path: 'registro', element: <Registro /> },
          {
            element: <ProtectedRoute />,
            children: [
              { path: 'dashboard', element: <Dashboard /> },
              { path: 'reservar/:servicioId', element: <ReservarCita /> },
            ],
          },
          {
            path: 'admin',
            element: <AdminRoute><AdminLayout /></AdminRoute>,
            children: [
              { index: true, element: <AdminResumen /> },
              { path: 'agenda', element: <AdminAgenda /> },
              { path: 'caja', element: <AdminCaja /> },
              // La antigua página de citas (hasta la Fase 8).
              { path: 'citas', element: <Navigate to="/admin/agenda" replace /> },
              { path: 'servicios', element: <AdminServicios /> },
              { path: 'equipo', element: <AdminEquipo /> },
              { path: 'trabajadores', element: <Navigate to="/admin/equipo" replace /> },
              { path: 'ausencias', element: <AdminAusencias /> },
              { path: 'clientes', element: <AdminClientas /> },
              { path: 'clientes/:id', element: <FichaDeClienta /> },
              { path: 'horarios', element: <AdminHorarios /> },
              { path: 'turnos', element: <Navigate to="/admin/horarios" replace /> },
              { path: 'informes', element: <AdminInformes /> },
            ],
          },
          // Cualquier otra dirección, con la cabecera y el pie de siempre.
          { path: '*', element: <PaginaNoEncontrada /> },
        ],
      },
    ],
  },
];

const router = createBrowserRouter(rutas);

export default router;
