import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Pie from './components/Pie';
import { Toaster } from "@/components/ui/sonner"

function App() {
  // El panel de administración no lleva pie: su layout se rediseña en la Fase 8.
  const enElPanel = useLocation().pathname.startsWith('/admin');

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:font-semibold focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      <Navbar />
      {/* tabIndex -1: el enlace "Saltar al contenido" puede llevar el foco aquí. */}
      <main id="contenido" tabIndex={-1} className="focus:outline-none">
        <Toaster richColors position="top-center" />
        <Outlet />
      </main>
      {!enElPanel && <Pie />}
    </>
  );
}

export default App;
