import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { toast } from "sonner";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { esDia } from "@/lib/agenda";
import { formatearImporte } from "@/lib/formato";

import FormularioDeCobro from "../FormularioDeCobro";
import NavegacionDeDias from "../NavegacionDeDias";
import { METODOS_DE_PAGO, diaLargo, horaDe, nombreCompleto } from "../agenda/textos";
import { useCaja } from "./useCaja";

const nombreDelMetodo = (valor) => METODOS_DE_PAGO.find((m) => m.valor === valor)?.nombre ?? valor;
const queYConQuien = (cita) => `${cita.servicio.nombre}, con ${cita.trabajador.nombre}`;

// La caja del día: el ticket del cierre (lo cobrado ese día, por la hora del cobro, y los totales por método,
// sumados en el backend) y lo que queda por cobrar, que se cobra desde aquí. /admin/caja?dia=yyyy-MM-dd.
export default function AdminCaja() {
  const [params, setParams] = useSearchParams();
  const dia = esDia(params.get("dia")) ? params.get("dia") : format(new Date(), "yyyy-MM-dd");
  const { caja, error, recargar } = useCaja(dia);
  const [cobrando, setCobrando] = useState(null);

  const cobrado = (mensaje) => {
    setCobrando(null);
    toast.success(mensaje);
    recargar();
  };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Caja</h1>
        <NavegacionDeDias dia={dia} titulo={diaLargo(dia)} onCambiarDia={(nuevo) => setParams({ dia: nuevo })} />
      </header>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar la caja.</EstadoError>
      ) : !caja ? (
        <Cargando>Cargando la caja…</Cargando>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,30rem)_1fr]">
          <Ticket caja={caja} />
          {caja.porCobrar.length > 0 && <PorCobrar citas={caja.porCobrar} onCobrar={setCobrando} />}
        </div>
      )}

      {cobrando && (
        <Dialog open onOpenChange={(abierto) => !abierto && setCobrando(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Cobrar a {nombreCompleto(cobrando.cliente)}</DialogTitle>
              <DialogDescription>
                {queYConQuien(cobrando)}, a las {horaDe(cobrando.fechaHoraInicio)}
              </DialogDescription>
            </DialogHeader>
            <FormularioDeCobro cita={cobrando} onCobrado={cobrado} onVolver={() => setCobrando(null)} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// El ticket del cierre de caja: borde de trazo discontinuo, cifras alineadas y el total al pie.
function Ticket({ caja }) {
  const numero = caja.cobros.length;

  return (
    <section aria-label="Ticket del día" className="rounded-sm border-2 border-dashed border-trazo bg-card px-5 py-4 sm:px-6">
      {numero === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Este día no hay cobros.</p>
      ) : (
        <ul aria-label="Cobros" className="divide-y divide-border">
          {caja.cobros.map((cita) => (
            <li key={cita.id} className="grid grid-cols-[auto_1fr_auto] gap-x-4 py-3">
              <span className="tabular-nums text-muted-foreground">{horaDe(cita.cobro.fechaHora)}</span>
              <div className="min-w-0">
                <p className="font-semibold">{nombreCompleto(cita.cliente)}</p>
                <p className="text-sm text-muted-foreground">{queYConQuien(cita)}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatearImporte(cita.cobro.importe)}</p>
                <p className="text-sm text-muted-foreground">{nombreDelMetodo(cita.cobro.metodoPago)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <table aria-label="Totales del día" className="mt-2 w-full border-t-2 border-dashed border-trazo">
        <tbody>
          {METODOS_DE_PAGO.map((metodo) => (
            <tr key={metodo.valor}>
              <th scope="row" className="pt-2 text-left font-normal">
                {metodo.nombre}
              </th>
              <td className="pt-2 text-right tabular-nums">{formatearImporte(caja.totalesPorMetodo[metodo.valor] ?? 0)}</td>
            </tr>
          ))}
          <tr className="text-lg font-semibold">
            <th scope="row" className="pt-4 text-left font-semibold">
              Total{" "}
              <span className="text-base font-normal text-muted-foreground">
                ({numero} {numero === 1 ? "cobro" : "cobros"})
              </span>
            </th>
            <td className="pt-4 text-right tabular-nums">{formatearImporte(caja.total)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

// Las citas del día que ya han empezado y no se han cobrado: lo que falta para cuadrar la caja.
function PorCobrar({ citas, onCobrar }) {
  return (
    <section aria-labelledby="por-cobrar" className="grid gap-3">
      <div>
        <h2 id="por-cobrar" className="text-xl font-semibold">
          Por cobrar ({citas.length})
        </h2>
        <p className="text-sm text-muted-foreground">Citas de este día que ya han empezado y aún no se han cobrado.</p>
      </div>
      <ul className="grid gap-2">
        {citas.map((cita) => (
          <li key={cita.id} className="flex items-center gap-4 rounded-lg border bg-card px-4 py-3">
            <span className="tabular-nums text-muted-foreground">{horaDe(cita.fechaHoraInicio)}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{nombreCompleto(cita.cliente)}</p>
              <p className="text-sm text-muted-foreground">{queYConQuien(cita)}</p>
            </div>
            <Button
              aria-label={`Cobrar a ${nombreCompleto(cita.cliente)}, de las ${horaDe(cita.fechaHoraInicio)}`}
              onClick={() => onCobrar(cita)}
            >
              Cobrar
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
