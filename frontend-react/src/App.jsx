import { Suspense } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import Navbar from './components/Navbar';
import Pie from './components/Pie';
import { Toaster } from "@/components/ui/sonner"
import { Cargando } from "@/components/estados/Estados";

function App() {
  // El panel de administración tiene su propia estructura (AdminLayout): su menú y su
  // <main id="contenido">, sin la cabecera ni el pie de la web.
  const enElPanel = useMatch('/admin/*') !== null;

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:font-semibold focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      {/* containerAriaLabel: el nombre con el que el lector de pantalla anuncia la zona de avisos. */}
      <Toaster richColors position="top-center" containerAriaLabel="Avisos" />
      {enElPanel ? (
        // La primera vez que se entra en el panel, mientras se descarga (ver router/AppRouter.jsx).
        <Suspense fallback={<Cargando className="py-24">Cargando la página…</Cargando>}>
          <Outlet />
        </Suspense>
      ) : (
        <>
          <Navbar />
          {/* tabIndex -1: el enlace "Saltar al contenido" puede llevar el foco aquí. */}
          <main id="contenido" tabIndex={-1} className="focus:outline-none">
            {/* Cada página se descarga al visitarla (ver router/AppRouter.jsx). */}
            <Suspense fallback={<Cargando className="py-24">Cargando la página…</Cargando>}>
              <Outlet />
            </Suspense>
          </main>
          <Pie />
        </>
      )}
    </>
  );
}

export default App;
