import { useState } from "react";
import { Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatearPrecio } from "@/lib/formato";
import { cancelarCitaDelSalon } from "@/services/citas";

import { diaLargo, estadoDe, horaDe, nombreCompleto } from "./textos";

// Mientras no ha empezado y no está cobrada ni cancelada, una cita se puede mover o cancelar.
const sePuedeCambiar = (cita, ahora) =>
  ["PENDIENTE", "CONFIRMADA"].includes(cita.estado) && !cita.cobro && new Date(cita.fechaHoraInicio) > ahora;

// El detalle de una cita de la agenda: cuándo, qué, con quién, el teléfono de la clienta y sus acciones.
// Cancelar pide confirmación en el mismo diálogo.
export default function DetalleDeCita({ cita, ahora, onCerrar, onMover, onHecho }) {
  const [confirmando, setConfirmando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState(null);

  const cancelar = async () => {
    setCancelando(true);
    setError(null);
    try {
      await cancelarCitaDelSalon(cita.id);
      onHecho("Cita cancelada.");
    } catch (e) {
      setError(e.response?.data?.message || "No se pudo cancelar la cita.");
      setCancelando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{nombreCompleto(cita.cliente)}</DialogTitle>
          <DialogDescription>
            {diaLargo(cita.fechaHoraInicio.slice(0, 10))}, de {horaDe(cita.fechaHoraInicio)} a{" "}
            {horaDe(cita.fechaHoraFin)}
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Servicio</dt>
          <dd>
            {cita.servicio.nombre}, {cita.servicio.duracionEnMinutos} min, {formatearPrecio(cita.servicio.precio)}
          </dd>
          <dt className="text-muted-foreground">Con</dt>
          <dd>{nombreCompleto(cita.trabajador)}</dd>
          <dt className="text-muted-foreground">Estado</dt>
          <dd>{estadoDe(cita)}</dd>
        </dl>

        {cita.cliente.telefono && (
          <a
            href={`tel:${cita.cliente.telefono}`}
            className="inline-flex items-center gap-2 self-start rounded-md font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Phone aria-hidden="true" className="size-4" />
            Llamar al {cita.cliente.telefono}
          </a>
        )}

        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}

        {sePuedeCambiar(cita, ahora) &&
          (confirmando ? (
            <div className="grid gap-3 rounded-lg bg-secondary p-4">
              <p className="text-sm">El hueco queda libre y la cita sigue en el historial de la clienta, como cancelada.</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setConfirmando(false)} disabled={cancelando}>
                  Volver
                </Button>
                <Button variant="destructive" onClick={cancelar} disabled={cancelando}>
                  {cancelando ? "Cancelando…" : "Sí, cancelar cita"}
                </Button>
              </div>
            </div>
          ) : (
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setConfirmando(true)}>
                Cancelar cita
              </Button>
              <Button onClick={() => onMover(cita)}>Mover</Button>
            </DialogFooter>
          ))}
      </DialogContent>
    </Dialog>
  );
}
