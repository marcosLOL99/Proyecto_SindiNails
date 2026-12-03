import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/useAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const paginas = [
  { nombre: "Inicio", ruta: "/" },
  { nombre: "Servicios", ruta: "/servicios" },
  { nombre: "Contacto", ruta: "/contacto" },
];

// Escritorio: la página actual lleva debajo el trazo violeta, sobre la línea de la cabecera.
const enlaceDeEscritorio = ({ isActive }) =>
  cn(
    "relative flex h-16 items-center px-3 font-semibold transition-colors hover:text-primary",
    isActive && "after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-trazo",
  );

// Móvil: enlaces grandes; la página actual, con el trazo a la izquierda.
const enlaceDelMenu = ({ isActive } = {}) =>
  cn(
    "flex min-h-12 w-full items-center border-l-2 px-4 text-lg font-semibold transition-colors hover:bg-accent",
    isActive ? "border-trazo bg-accent" : "border-transparent",
  );

export default function Navbar() {
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const botonDelMenu = useRef(null);
  const { isAuthenticated, user, logout, isAdmin } = useAuth();

  // Al cambiar de página por cualquier vía (Atrás, un enlace de la página, una redirección)
  // el menú del móvil se cierra.
  const { pathname } = useLocation();
  const [paginaDelMenu, setPaginaDelMenu] = useState(pathname);
  if (pathname !== paginaDelMenu) {
    setPaginaDelMenu(pathname);
    setAbierto(false);
  }

  const cerrarMenu = () => setAbierto(false);

  // Escape cierra el menú del móvil y devuelve el foco al botón que lo abrió.
  useEffect(() => {
    if (!abierto) return undefined;
    const alPulsarTecla = (evento) => {
      if (evento.key === "Escape") {
        setAbierto(false);
        botonDelMenu.current?.focus();
      }
    };
    document.addEventListener("keydown", alPulsarTecla);
    return () => document.removeEventListener("keydown", alPulsarTecla);
  }, [abierto]);

  // Primero se sale al inicio: si se cerrara antes la sesión, la ruta privada en la que
  // estuviera la usuaria la mandaría al login.
  const cerrarSesion = async () => {
    cerrarMenu();
    await navigate("/");
    logout();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link
          to="/"
          onClick={cerrarMenu}
          className="mr-auto flex items-baseline gap-1 rounded-sm transition-colors hover:text-primary"
        >
          <span translate="no" className="font-display text-2xl font-semibold tracking-tight">
            Sindi Nails
          </span>
          <span aria-hidden="true" className="text-lg text-destello">
            ✦
          </span>
        </Link>

        <nav aria-label="Principal" className="hidden md:flex">
          {paginas.map((pagina) => (
            <NavLink key={pagina.ruta} to={pagina.ruta} end className={enlaceDeEscritorio}>
              {pagina.nombre}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-1 md:ml-4 md:flex">
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="px-3">
                  <span
                    aria-hidden="true"
                    className="flex size-8 items-center justify-center rounded-full bg-secondary text-sm font-bold"
                  >
                    {user?.nombre?.[0]}
                  </span>
                  Hola, {user?.nombre}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem asChild className="min-h-10 cursor-pointer text-base">
                  <Link to="/dashboard">Mi panel</Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild className="min-h-10 cursor-pointer text-base">
                    <Link to="/admin">Panel de administración</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={cerrarSesion}
                  className="min-h-10 cursor-pointer text-base text-destructive focus:text-destructive"
                >
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="ghost" className="px-3">
                <Link to="/login">Iniciar sesión</Link>
              </Button>
              <Button asChild variant="ghost" className="px-3">
                <Link to="/registro">Registrarse</Link>
              </Button>
            </>
          )}
        </div>

        <Button asChild className="px-4 sm:px-6 md:ml-2">
          <Link to="/servicios" onClick={cerrarMenu}>
            Reservar cita
          </Link>
        </Button>

        <Button
          ref={botonDelMenu}
          variant="ghost"
          size="icon"
          className="-mr-2 md:hidden"
          aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={abierto}
          aria-controls="menu-movil"
          onClick={() => setAbierto(!abierto)}
        >
          {abierto ? <X className="!size-6" /> : <Menu className="!size-6" />}
        </Button>
      </div>

      {abierto && (
        <nav
          id="menu-movil"
          aria-label="Menú"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border pb-4 md:hidden"
        >
          <ul className="py-2">
            {paginas.map((pagina) => (
              <li key={pagina.ruta}>
                <NavLink to={pagina.ruta} end onClick={cerrarMenu} className={enlaceDelMenu}>
                  {pagina.nombre}
                </NavLink>
              </li>
            ))}
          </ul>
          <ul className="mx-4 border-t border-border pt-2">
            {isAuthenticated ? (
              <>
                <li>
                  <NavLink to="/dashboard" onClick={cerrarMenu} className={enlaceDelMenu}>
                    Mi panel
                  </NavLink>
                </li>
                {isAdmin && (
                  <li>
                    <NavLink to="/admin" onClick={cerrarMenu} className={enlaceDelMenu}>
                      Panel de administración
                    </NavLink>
                  </li>
                )}
                <li>
                  <button type="button" onClick={cerrarSesion} className={cn(enlaceDelMenu(), "text-destructive")}>
                    Cerrar sesión
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <NavLink to="/login" onClick={cerrarMenu} className={enlaceDelMenu}>
                    Iniciar sesión
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/registro" onClick={cerrarMenu} className={enlaceDelMenu}>
                    Registrarse
                  </NavLink>
                </li>
              </>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
