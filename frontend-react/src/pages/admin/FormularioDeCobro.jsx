import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { formatearImporte } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { cobrarCita } from "@/services/citas";

import { METODOS_DE_PAGO, comoSePago } from "./agenda/textos";

// Euros con coma o punto y dos decimales como mucho: "20", "17,5", "17.50".
const IMPORTE = /^\d+([.,]\d{1,2})?$/;

const esquema = z.object({
  importe: z
    .string()
    .trim()
    .min(1, "Escribe el importe.")
    .regex(IMPORTE, "Escribe el importe con dos decimales como mucho (17,50)."),
  metodoPago: z.enum(
    METODOS_DE_PAGO.map((m) => m.valor),
    { error: "Elige cómo ha pagado." },
  ),
});

const aNumero = (importe) => Number(importe.trim().replace(",", "."));

// "Cobrar 17,50 € con tarjeta", o solo "Cobrar" mientras falta el importe o el método.
const textoDelBoton = (importe, metodoPago) =>
  IMPORTE.test(importe?.trim() ?? "") && metodoPago
    ? `Cobrar ${formatearImporte(aNumero(importe))} ${comoSePago(metodoPago)}`
    : "Cobrar";

// Cobrar una cita: el importe sale con el precio del servicio (se puede cambiar: un descuento, una propina) y
// el método se elige siempre. Lo usan el detalle de la cita de la agenda y la caja del día.
// onCobrado recibe el texto del aviso ("Cobrado: 20,00 € con tarjeta."); si el cobro falla, lo dice aquí.
export default function FormularioDeCobro({ cita, onCobrado, onVolver }) {
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: { importe: String(cita.servicio.precio).replace(".", ","), metodoPago: undefined },
  });
  const [importe, metodoPago] = watch(["importe", "metodoPago"]);

  const cobrar = async (datos) => {
    const cobro = { importe: aNumero(datos.importe), metodoPago: datos.metodoPago };
    try {
      await cobrarCita(cita.id, cobro);
      onCobrado(`Cobrado: ${formatearImporte(cobro.importe)} ${comoSePago(cobro.metodoPago)}.`);
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudo cobrar la cita." });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(cobrar)} className="grid gap-4 rounded-lg bg-secondary p-4">
      <Campo
        id={`importe-${cita.id}`}
        etiqueta="Importe"
        inputMode="decimal"
        autoComplete="off"
        error={errors.importe?.message}
        {...register("importe")}
      />

      <fieldset
        className="grid gap-2"
        aria-invalid={errors.metodoPago ? true : undefined}
        aria-describedby={errors.metodoPago ? `metodo-${cita.id}-error` : undefined}
      >
        <legend className="mb-2 text-sm font-medium">Cómo ha pagado</legend>
        <div className="grid grid-cols-3 gap-2">
          {METODOS_DE_PAGO.map((metodo) => (
            <label
              key={metodo.valor}
              className={cn(
                "relative flex min-h-12 cursor-pointer items-center justify-center rounded-lg border-2 border-input bg-background px-2 text-sm font-semibold transition-colors",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                metodoPago === metodo.valor && "border-primary bg-primary text-primary-foreground",
              )}
            >
              <input type="radio" value={metodo.valor} className="sr-only" {...register("metodoPago")} />
              {metodo.nombre}
            </label>
          ))}
        </div>
        {errors.metodoPago && (
          <p id={`metodo-${cita.id}-error`} className="text-sm font-semibold text-destructive">
            {errors.metodoPago.message}
          </p>
        )}
      </fieldset>

      {errors.root && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {errors.root.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onVolver} disabled={isSubmitting}>
          Volver
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Cobrando…" : textoDelBoton(importe, metodoPago)}
        </Button>
      </div>
    </form>
  );
}
