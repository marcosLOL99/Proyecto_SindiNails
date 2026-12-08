import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { cn } from "@/lib/utils";

import FormularioDeTrabajadora from "./FormularioDeTrabajadora";
import { useEquipo } from "./useEquipo";

// Cuántos servicios del catálogo hace ("Hace 2 de 4").
function cuantosHace(trabajadora, servicios) {
  const hace = servicios.filter((s) => trabajadora.servicios.includes(s.id)).length;
  if (hace === 0) return "No hace ningún servicio";
  if (hace === servicios.length) return servicios.length === 1 ? "Hace el único servicio" : `Hace los ${hace} servicios`;
  return `Hace ${hace} de ${servicios.length}`;
}

// El equipo del salón: una fila por trabajadora (su color, si está inactiva y cuántos servicios hace). Cada una
// se pulsa para editarla: datos, color, si puede recibir citas y qué servicios hace.
export default function AdminEquipo() {
  const { equipo, servicios, catalogo, error, recargar } = useEquipo();
  // null, {} (nueva) o { trabajadora } (editar).
  const [editando, setEditando] = useState(null);

  const guardada = (mensaje) => {
    toast.success(mensaje);
    setEditando(null);
    recargar();
  };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Equipo</h1>
        {equipo && (
          <Button onClick={() => setEditando({})}>
            <UserPlus aria-hidden="true" />
            Nueva trabajadora
          </Button>
        )}
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar el equipo.</EstadoError>
      ) : !equipo ? (
        <Cargando>Cargando el equipo…</Cargando>
      ) : equipo.length === 0 ? (
        <EstadoVacio titulo="Aún no hay nadie en el equipo">
          Da de alta a la primera trabajadora con «Nueva trabajadora».
        </EstadoVacio>
      ) : (
        <ul aria-label="Equipo" className="max-w-3xl divide-y border-y">
          {equipo.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setEditando({ trabajadora: t })}
                className={cn(
                  "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-md px-2 py-3 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_auto]",
                  !t.activo && "text-muted-foreground",
                )}
              >
                <span aria-hidden="true" className={cn("size-3 rounded-full", colorDe(t).fondo, !t.activo && "opacity-50")} />
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                  <span className="break-words font-semibold">
                    {t.nombre} {t.apellidos}
                  </span>
                  {!t.activo && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                      Inactiva
                    </span>
                  )}
                </span>
                <span className="col-start-2 text-sm text-muted-foreground sm:col-start-3">
                  {cuantosHace(t, servicios)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <FormularioDeTrabajadora
          trabajadora={editando.trabajadora}
          equipo={equipo}
          servicios={servicios}
          catalogo={catalogo}
          onGuardada={guardada}
          onCerrar={() => setEditando(null)}
        />
      )}
    </div>
  );
}
