import { Suspense } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarOff, ChartColumn, Clock, Contact, Ellipsis, Globe, LogOut, ReceiptEuro, Sparkles, Sun, Users } from 'lucide-react';

import { useAuth } from '@/context/useAuth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Cargando } from '@/components/estados/Estados';
import logo from '@/assets/SindiNailsLogoSinFondo.webp';

// Estructura del panel (dirección "Trazo", ver DISENO.md): menú de tinta con el logo y el
// contenido sobre el fondo claro. En el móvil, el menú es una barra inferior con las secciones
// de cada día y "Más"; en la tablet, una columna de iconos; en el ordenador, la columna entera.
// Mientras se construyen las páginas nuevas (Fases 8 y 9), cada sección lleva a la actual.
const secciones = [
  { nombre: 'Hoy', ruta: '/admin', Icono: Sun, deCadaDia: true },
  { nombre: 'Agenda', ruta: '/admin/agenda', Icono: CalendarDays, deCadaDia: true },
  { nombre: 'Caja', ruta: '/admin/caja', Icono: ReceiptEuro, deCadaDia: true },
  { nombre: 'Clientas', ruta: '/admin/clientes', Icono: Users, deCadaDia: true },
  { nombre: 'Servicios', ruta: '/admin/servicios', Icono: Sparkles },
  { nombre: 'Equipo', ruta: '/admin/equipo', Icono: Contact },
  { nombre: 'Horarios', ruta: '/admin/horarios', Icono: Clock },
  { nombre: 'Ausencias', ruta: '/admin/ausencias', Icono: CalendarOff },
  { nombre: 'Informes', ruta: '/admin/informes', Icono: ChartColumn },
];

// El foco, en turquesa: el violeta de siempre no se ve sobre la tinta.
const focoSobreTinta = 'focus-visible:outline-destello';

// Móvil: icono y nombre en columna, la sección elegida con el trazo turquesa arriba.
// Tablet: igual, en la columna, con el trazo a la izquierda. Ordenador: en fila.
const enlaceDelMenu = ({ isActive }) =>
  cn(
    'relative flex h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-semibold text-panel-muted transition-colors hover:text-panel-foreground',
    'md:h-auto md:py-3 md:hover:bg-panel-accent lg:h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-6 lg:text-base',
    focoSobreTinta,
    "before:absolute before:rounded-full before:bg-destello before:content-['']",
    'before:inset-x-5 before:top-0 before:h-0.5 md:before:inset-x-auto md:before:inset-y-2 md:before:left-0 md:before:h-auto md:before:w-0.5',
    isActive ? 'text-panel-foreground md:bg-panel-accent' : 'before:hidden',
  );

const accionDelPie = cn(
  'flex w-full flex-col items-center gap-1 rounded-md py-2 text-xs font-semibold text-panel-muted transition-colors hover:bg-panel-accent hover:text-panel-foreground',
  'lg:min-h-11 lg:flex-row lg:gap-3 lg:px-4 lg:text-base',
  focoSobreTinta,
);

const elementoDeMas = 'min-h-11 cursor-pointer text-base';

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const nombreCompleto = [user?.nombre, user?.apellidos].filter(Boolean).join(' ');

  // Primero se sale de la web: si se cerrara antes la sesión, AdminRoute llevaría al login.
  const cerrarSesion = async () => {
    await navigate('/');
    logout();
  };

  return (
    <div className="min-h-dvh md:flex">
      <aside className="bg-panel text-panel-foreground md:sticky md:top-0 md:flex md:h-dvh md:w-24 md:shrink-0 md:flex-col lg:w-64">
        <Link
          to="/admin"
          className={cn('flex justify-center rounded-md px-4 md:px-2 md:pt-4 lg:px-6 lg:pt-6', focoSobreTinta)}
        >
          {/* La imagen es cuadrada y el dibujo ocupa la franja central: se recorta arriba y abajo.
              width y height dicen la proporción que se ve (2,2), para reservar el sitio antes de cargarla. */}
          <img
            src={logo}
            alt="Sindi Nails Beauty Studio"
            width={220}
            height={100}
            className="aspect-[2.2] h-14 w-auto object-cover md:h-auto md:w-full"
          />
        </Link>

        <nav
          aria-label="Panel de administración"
          data-barra-del-panel
          className="fixed inset-x-0 bottom-0 z-40 border-t border-panel-accent bg-panel pb-[env(safe-area-inset-bottom)] md:static md:mt-6 md:flex-1 md:overflow-y-auto md:border-0 md:pb-0"
        >
          <ul className="flex md:flex-col">
            {secciones.map(({ nombre, ruta, Icono, deCadaDia }) => (
              <li key={ruta} className={cn('flex-1 md:flex-none', !deCadaDia && 'hidden md:block')}>
                <NavLink to={ruta} end={ruta === '/admin'} className={enlaceDelMenu}>
                  {({ isActive }) => (
                    <>
                      <Icono aria-hidden="true" className="size-5 shrink-0" />
                      <span className="text-center lg:text-left">{nombre}</span>
                      {isActive && (
                        <span aria-hidden="true" className="ml-auto hidden text-destello lg:inline">
                          ✦
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
            <li className="flex-1 md:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(enlaceDelMenu({ isActive: false }), 'w-full')}
                >
                  <Ellipsis aria-hidden="true" className="size-5" />
                  <span>Más</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="min-w-56">
                  {secciones
                    .filter((seccion) => !seccion.deCadaDia)
                    .map(({ nombre, ruta, Icono }) => (
                      <DropdownMenuItem key={ruta} asChild className={elementoDeMas}>
                        <Link to={ruta}>
                          <Icono aria-hidden="true" />
                          {nombre}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className={elementoDeMas}>
                    <Link to="/">
                      <Globe aria-hidden="true" />
                      Ver la web
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={cerrarSesion}
                    className={cn(elementoDeMas, 'text-destructive focus:text-destructive')}
                  >
                    <LogOut aria-hidden="true" />
                    Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          </ul>
        </nav>

        {/* Tablet y ordenador: quién ha iniciado sesión, la web y cerrar sesión. En el móvil, en "Más". */}
        <div className="hidden space-y-1 border-t border-panel-accent p-2 md:block lg:p-4">
          <p className="flex items-center justify-center gap-3 py-2 lg:justify-start lg:px-4">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destello font-bold text-destello-foreground"
            >
              {user?.nombre?.[0]}
            </span>
            <span className="sr-only truncate font-semibold lg:not-sr-only">{nombreCompleto}</span>
          </p>
          <Link to="/" className={accionDelPie}>
            <Globe aria-hidden="true" className="size-5 shrink-0" />
            Ver la web
          </Link>
          <button type="button" onClick={cerrarSesion} className={accionDelPie}>
            <LogOut aria-hidden="true" className="size-5 shrink-0" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* tabIndex -1: el enlace "Saltar al contenido" (App.jsx) puede llevar el foco aquí.
          En el móvil deja sitio abajo para la barra del menú. */}
      <main
        id="contenido"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 pb-24 pt-6 focus:outline-none sm:px-6 md:pb-10 md:pt-8 lg:px-10"
      >
        <div className="mx-auto max-w-7xl">
          {/* Cada sección se descarga al visitarla (ver router/AppRouter.jsx): el menú se queda. */}
          <Suspense fallback={<Cargando className="py-24">Cargando la página…</Cargando>}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
