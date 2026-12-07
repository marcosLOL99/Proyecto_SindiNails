import { useState } from "react";
import { Link } from "react-router-dom";
import { Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatearImporte, formatearPrecio } from "@/lib/formato";
import { anularCobro, cancelarCitaDelSalon, deshacerNoVino, marcarNoVino } from "@/services/citas";

import FormularioDeCobro from "../FormularioDeCobro";

import { comoSePago, diaLargo, estadoDe, horaDe, nombreCompleto } from "./textos";

const sinCerrar = (cita) => ["PENDIENTE", "CONFIRMADA"].includes(cita.estado) && !cita.cobro;
const haEmpezado = (cita, ahora) => new Date(cita.fechaHoraInicio) <= ahora;

// Lo que se puede hacer con la cita. Antes de empezar se mueve o se cancela; una vez empezada, se marca «No vino».
// Se cobra mientras no esté cobrada, cancelada ni «No vino» (también antes de empezar: quien paga al llegar).
const accionesDe = (cita, ahora) => ({
  cobrar: !cita.cobro && !["CANCELADA", "NO_PRESENTADA"].includes(cita.estado),
  moverOCancelar: sinCerrar(cita) && !haEmpezado(cita, ahora),
  noVino: sinCerrar(cita) && haEmpezado(cita, ahora),
  anularCobro: Boolean(cita.cobro),
  deshacerNoVino: cita.estado === "NO_PRESENTADA",
});

// Las acciones que piden confirmación en el mismo diálogo: qué explican y qué hacen.
const CONFIRMACIONES = {
  cancelar: {
    explicacion: "El hueco queda libre y la cita sigue en el historial de la clienta, como cancelada.",
    boton: "Sí, cancelar cita",
    enCurso: "Cancelando…",
    hacer: cancelarCitaDelSalon,
    hecho: "Cita cancelada.",
    fallo: "No se pudo cancelar la cita.",
  },
  noVino: {
    explicacion: "Quedará en el historial de la clienta. Si te equivocas, se puede deshacer.",
    boton: "Sí, no vino",
    enCurso: "Guardando…",
    hacer: marcarNoVino,
    hecho: "Marcada como «No vino».",
    fallo: "No se pudo marcar «No vino».",
  },
  anularCobro: {
    explicacion: "La cita queda sin cobrar y sale de la caja del día. Después se puede volver a cobrar.",
    boton: "Sí, anular cobro",
    enCurso: "Anulando…",
    hacer: anularCobro,
    hecho: "Cobro anulado.",
    fallo: "No se pudo anular el cobro.",
  },
};

// El detalle de una cita de la agenda: cuándo, qué, con quién, el teléfono de la clienta y sus acciones
// (cobrar, mover, cancelar, «No vino» y deshacer los errores). Todo se confirma en el mismo diálogo.
export default function DetalleDeCita({ cita, ahora, onCerrar, onMover, onHecho }) {
  // null, "cobrar" o una de CONFIRMACIONES: lo que se está haciendo ahora en el diálogo.
  const [abierta, setAbierta] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const acciones = accionesDe(cita, ahora);
  const confirmacion = CONFIRMACIONES[abierta];

  const ejecutar = async (hacer, hecho, fallo) => {
    setEnviando(true);
    setError(null);
    try {
      await hacer(cita.id);
      onHecho(hecho);
    } catch (e) {
      setError(e.response?.data?.message || fallo);
      setEnviando(false);
    }
  };

  const abrir = (accion) => {
    setError(null);
    setAbierta(accion);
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
          {cita.cobro && (
            <>
              <dt className="text-muted-foreground">Cobro</dt>
              <dd>
                Cobrado {formatearImporte(cita.cobro.importe)} {comoSePago(cita.cobro.metodoPago)} a las{" "}
                {horaDe(cita.cobro.fechaHora)}
              </dd>
            </>
          )}
        </dl>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {cita.cliente.telefono && (
            <a
              href={`tel:${cita.cliente.telefono}`}
              className="inline-flex items-center gap-2 self-start rounded-md font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Phone aria-hidden="true" className="size-4" />
              Llamar al {cita.cliente.telefono}
            </a>
          )}
          <Link
            to={`/admin/clientes/${cita.cliente.id}`}
            className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Ver la ficha de {nombreCompleto(cita.cliente)}
          </Link>
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}

        {abierta === "cobrar" && (
          <FormularioDeCobro cita={cita} onCobrado={onHecho} onVolver={() => setAbierta(null)} />
        )}

        {confirmacion && (
          <div className="grid gap-3 rounded-lg bg-secondary p-4">
            <p className="text-sm">{confirmacion.explicacion}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setAbierta(null)} disabled={enviando}>
                Volver
              </Button>
              <Button
                variant={abierta === "cancelar" ? "destructive" : "default"}
                onClick={() => ejecutar(confirmacion.hacer, confirmacion.hecho, confirmacion.fallo)}
                disabled={enviando}
              >
                {enviando ? confirmacion.enCurso : confirmacion.boton}
              </Button>
            </div>
          </div>
        )}

        {!abierta && (
          <DialogFooter className="flex-wrap gap-2">
            {acciones.anularCobro && (
              <Button variant="outline" onClick={() => abrir("anularCobro")}>
                Anular cobro
              </Button>
            )}
            {acciones.deshacerNoVino && (
              <Button
                variant="outline"
                disabled={enviando}
                onClick={() => ejecutar(deshacerNoVino, "«No vino» deshecho.", "No se pudo deshacer «No vino».")}
              >
                {enviando ? "Deshaciendo…" : "Deshacer «No vino»"}
              </Button>
            )}
            {acciones.moverOCancelar && (
              <>
                <Button variant="outline" onClick={() => abrir("cancelar")}>
                  Cancelar cita
                </Button>
                <Button variant="outline" onClick={() => onMover(cita)}>
                  Mover
                </Button>
              </>
            )}
            {acciones.noVino && (
              <Button variant="outline" onClick={() => abrir("noVino")}>
                No vino
              </Button>
            )}
            {acciones.cobrar && <Button onClick={() => abrir("cobrar")}>Cobrar</Button>}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
