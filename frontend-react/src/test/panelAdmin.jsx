// El panel de administración montado como en la app (AdminRoute + AdminLayout + página),
// con la sesión de la administradora ya iniciada.
import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, Navigate, RouterProvider } from "react-router-dom";

import App from "../App.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import AdminRoute from "../context/AdminRoute.jsx";
import AdminLayout from "../pages/admin/AdminLayout.jsx";
import AdminResumen from "../pages/admin/resumen/AdminResumen.jsx";
import AdminAgenda from "../pages/admin/agenda/AdminAgenda.jsx";
import AdminCaja from "../pages/admin/caja/AdminCaja.jsx";
import AdminServicios from "../pages/admin/servicios/AdminServicios.jsx";
import AdminAusencias from "../pages/admin/ausencias/AdminAusencias.jsx";
import AdminEquipo from "../pages/admin/equipo/AdminEquipo.jsx";
import AdminClientas from "../pages/admin/clientas/AdminClientas.jsx";
import FichaDeClienta from "../pages/admin/clientas/FichaDeClienta.jsx";
import AdminHorarios from "../pages/admin/horarios/AdminHorarios.jsx";
import AdminInformes from "../pages/admin/informes/AdminInformes.jsx";
import { administradora, iniciarSesionComo } from "./autenticacion.jsx";

export const sesionDeAdministradora = () =>
  http.get("*/api/users/me", () => HttpResponse.json(administradora));

export const abrirPanelAdmin = (ruta) => {
  iniciarSesionComo("ADMIN");
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <App />,
        children: [
          { index: true, element: <h1>Inicio</h1> },
          {
            path: "admin",
            element: (
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            ),
            children: [
              { index: true, element: <AdminResumen /> },
              { path: "agenda", element: <AdminAgenda /> },
              { path: "caja", element: <AdminCaja /> },
              { path: "citas", element: <Navigate to="/admin/agenda" replace /> },
              { path: "servicios", element: <AdminServicios /> },
              { path: "equipo", element: <AdminEquipo /> },
          { path: "trabajadores", element: <Navigate to="/admin/equipo" replace /> },
          { path: "ausencias", element: <AdminAusencias /> },
              { path: "clientes", element: <AdminClientas /> },
              { path: "clientes/:id", element: <FichaDeClienta /> },
              { path: "horarios", element: <AdminHorarios /> },
              { path: "turnos", element: <Navigate to="/admin/horarios" replace /> },
              { path: "informes", element: <AdminInformes /> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [ruta] },
  );

  render(
    <StrictMode>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </StrictMode>,
  );

  return router;
};

// La fila de una tabla, por el texto de una de sus celdas.
export const filaCon = (texto) => screen.getByRole("row", { name: new RegExp(texto) });

// Elige una opción de un Select de Radix: abre el desplegable y pulsa la opción.
export const elegirOpcion = async (usuaria, desplegable, opcion) => {
  await usuaria.click(desplegable);
  await usuaria.click(await screen.findByRole("option", { name: opcion }));
};
