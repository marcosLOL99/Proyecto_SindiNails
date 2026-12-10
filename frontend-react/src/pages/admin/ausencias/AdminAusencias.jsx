import { useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { describirPeriodo } from "@/lib/ausencias";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { cn } from "@/lib/utils";

import FormularioDeAusencia from "./FormularioDeAusencia";
import { useAusencias } from "./useAusencias";

const enMinuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);
const porInicio = (a, b) => a.fechaHoraInicio.localeCompare(b.fechaHoraInicio);

// Los cierres de todo el salón y las ausencias de cada trabajadora: las que aún no han acabado (o todas, con
// «Ver también las pasadas»), por fecha. En esas horas no se puede reservar.
export default function AdminAusencias() {
  const { equipo, cierres, ausencias, error, recargar, crear, borrar } = useAusencias();
  const [conPasadas, setConPasadas] = useState(false);
  const [creando, setCreando] = useState(false);
  const [borrando, setBorrando] = useState(null);

  const ahora = new Date();
  const visibles = (lista) =>
    lista.filter((p) => conPasadas || new Date(p.fechaHoraFin) > ahora).sort(porInicio);

  const confirmarBorrado = async () => {
    const delSalon = !borrando.trabajadora;
    try {
      await borrar(borrando.id);
      toast.success(delSalon ? "Cierre borrado." : "Ausencia borrada.");
    } catch (e) {
      toast.error(e.response?.data?.message ?? "No se pudo borrar.");
    } finally {
      setBorrando(null);
    }
  };

  const lista = (titulo, periodos, vacia) => (
    <section aria-labelledby={`titulo-${titulo}`} className="grid gap-3">
      <h2 id={`titulo-${titulo}`} className="font-display text-2xl">
        {titulo}
      </h2>
      {periodos.length === 0 && <p className="text-muted-foreground">{vacia}</p>}
      <ul aria-label={titulo} className={cn("divide-y", periodos.length > 0 && "border-y")}>
        {periodos.map((p) => {
          const periodo = describirPeriodo(p.fechaHoraInicio, p.fechaHoraFin, ahora);
          const quien = p.trabajadora ? `${p.trabajadora.nombre} ${p.trabajadora.apellidos}` : null;
          const pasada = new Date(p.fechaHoraFin) <= ahora;
          return (
            <li
              key={p.id}
              className={cn("flex items-center gap-3 px-2 py-3", pasada && "text-muted-foreground")}
            >
              {p.trabajadora && (
                <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-full", colorDe(p.trabajadora).fondo)} />
              )}
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="break-words font-semibold">{p.motivo}</span>
                <span className="text-sm text-muted-foreground">{quien ? `${quien} · ${periodo}` : periodo}</span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Borrar «${p.motivo}» ${quien ? `de ${quien}` : "del salón"}, ${enMinuscula(periodo)}`}
                onClick={() => setBorrando({ ...p, periodo, quien })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className="grid max-w-3xl gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Ausencias</h1>
        {equipo && (
          <Button onClick={() => setCreando(true)}>
            <CalendarPlus aria-hidden="true" />
            Nueva ausencia
          </Button>
        )}
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudieron cargar las ausencias.</EstadoError>
      ) : !equipo ? (
        <Cargando>Cargando las ausencias…</Cargando>
      ) : (
        <>
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start"
            aria-pressed={conPasadas}
            onClick={() => setConPasadas((v) => !v)}
          >
            Ver también las pasadas
          </Button>
          {lista("Cierres del salón", visibles(cierres), conPasadas ? "No hay cierres." : "No hay cierres próximos.")}
          {lista(
            "Ausencias del equipo",
            visibles(ausencias),
            conPasadas ? "No hay ausencias." : "No hay ausencias próximas.",
          )}
        </>
      )}

      {creando && (
        <FormularioDeAusencia equipo={equipo.filter((t) => t.activo)} crear={crear} onCerrar={() => setCreando(false)} />
      )}

      <AlertDialog open={Boolean(borrando)} onOpenChange={(abierto) => !abierto && setBorrando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar «{borrando?.motivo}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {borrando?.quien ?? "Todo el salón"}: {borrando && enMinuscula(borrando.periodo)}. Esas horas se podrán
              volver a reservar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarBorrado} className={buttonVariants({ variant: "destructive" })}>
              Sí, borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
