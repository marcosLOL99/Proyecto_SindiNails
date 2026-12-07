// Utilidades comunes de los tests de autenticación: tokens de prueba, usuarias y la
// aplicación montada con los providers y los componentes de rutas reales.
import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import App from "../App.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import AdminRoute from "../context/AdminRoute.jsx";
import Login from "../pages/publico/Login.jsx";
import Registro from "../pages/publico/Registro.jsx";
import ProtectedRoute from "../router/ProtectedRoute.jsx";
import Servicios from "../pages/publico/Servicios.jsx";
import ReservarCita from "../pages/cliente/ReservarCita.jsx";

const base64Url = (objeto) =>
  btoa(JSON.stringify(objeto)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// Un JWT con la forma de los del backend (claim "role"). El frontend no comprueba la
// firma, así que basta con una firma cualquiera.
export const tokenDe = (role, email = "laura@example.com") =>
  `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url({ role, sub: email })}.firma`;

export const clienta = {
  id: 1,
  nombre: "Laura",
  apellidos: "Pérez",
  email: "laura@example.com",
  telefono: "600111222",
  role: "USER",
};

export const administradora = {
  id: 2,
  nombre: "Sindi",
  apellidos: "García",
  email: "sindi@example.com",
  telefono: "600333444",
  role: "ADMIN",
};

export const iniciarSesionComo = (role) => localStorage.setItem("token", tokenDe(role));

// Se monta como en main.jsx, con StrictMode. Las páginas de inicio, del panel de la clienta
// y del de administración se sustituyen por un encabezado (los tests de autenticación solo
// prueban quién llega a cada sitio); quien necesite el panel real lo pasa en `dashboard`.
export const renderizarApp = (rutaInicial, { dashboard = <h1>Mi panel</h1> } = {}) => {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <App />,
        children: [
          { index: true, element: <h1>Inicio</h1> },
          { path: "login", element: <Login /> },
          { path: "registro", element: <Registro /> },
          { path: "servicios", element: <Servicios /> },
          {
            element: <ProtectedRoute />,
            children: [
              { path: "dashboard", element: dashboard },
              { path: "reservar/:servicioId", element: <ReservarCita /> },
            ],
          },
          {
            // Con "/*", cualquier página del panel ("/admin/agenda") pasa por AdminRoute.
            path: "admin/*",
            element: (
              <AdminRoute>
                <h1>Panel de administración</h1>
              </AdminRoute>
            ),
          },
          { path: "*", element: <h1>Página no encontrada</h1> },
        ],
      },
    ],
    { initialEntries: [rutaInicial] },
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
