import { createBrowserRouter, Navigate } from 'react-router-dom';

import App from '../App.jsx';
import Home from '../pages/publico/Home.jsx';
import Servicios from '../pages/publico/Servicios.jsx';
import Contacto from '../pages/publico/Contacto.jsx';
import Login from '../pages/publico/Login.jsx';
import Registro from '../pages/publico/Registro.jsx';
import PaginaNoEncontrada from '../pages/publico/PaginaNoEncontrada.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminRoute from '../context/AdminRoute.jsx';
import Dashboard from '../pages/cliente/Dashboard.jsx';
import ReservarCita from '../pages/cliente/ReservarCita.jsx';
import AdminLayout from '../pages/admin/AdminLayout.jsx';
import AdminResumen from '../pages/admin/resumen/AdminResumen.jsx';
import AdminAgenda from '../pages/admin/agenda/AdminAgenda.jsx';
import AdminCaja from '../pages/admin/caja/AdminCaja.jsx';
import AdminServicios from '../pages/admin/servicios/AdminServicios.jsx';
import AdminAusencias from '../pages/admin/ausencias/AdminAusencias.jsx';
import AdminEquipo from '../pages/admin/equipo/AdminEquipo.jsx';
import AdminClientas from '../pages/admin/clientas/AdminClientas.jsx';
import FichaDeClienta from '../pages/admin/clientas/FichaDeClienta.jsx';
import AdminHorarios from '../pages/admin/horarios/AdminHorarios.jsx';
import AdminInformes from '../pages/admin/informes/AdminInformes.jsx';

export const rutas = [
  {
    path: '/',
    element: <App />,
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
];

const router = createBrowserRouter(rutas);

export default router;
