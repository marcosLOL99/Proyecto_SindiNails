import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DIAS_DE_LA_SEMANA, aHorarioDeLaApi, aTramosDelFormulario, esquemaDeTramos, tramosPorDia } from "@/lib/horarios";

import TramosDelDia from "./TramosDelDia";

const esquema = z.object({ dias: z.array(z.object({ tramos: esquemaDeTramos })) });

// El horario habitual de una trabajadora, día a día. `guardar` lanza el error del backend (409 si deja citas fuera).
export default function FormularioDeHorario({ trabajadora, horario, guardar, onCerrar }) {
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: { dias: tramosPorDia(horario).map((tramos) => ({ tramos: aTramosDelFormulario(tramos) })) },
  });
  // Con el lunes libre, copiarlo dejaría libres los demás días: no se ofrece.
  const elLunesTrabaja = useWatch({ control, name: "dias.0.tramos" }).length > 0;

  const copiarElLunes = () => {
    const lunes = getValues("dias.0.tramos");
    for (let i = 1; i < 7; i++) {
      if (getValues(`dias.${i}.tramos`).length > 0) {
        setValue(`dias.${i}.tramos`, lunes.map((t) => ({ ...t })));
      }
    }
  };

  const enviar = async (valores) => {
    try {
      await guardar(aHorarioDeLaApi(valores));
      toast.success("Horario guardado.");
      onCerrar();
    } catch (error) {
      setError("root.servidor", { message: error.response?.data?.message ?? "No se pudo guardar el horario." });
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            Horario de {trabajadora.nombre} {trabajadora.apellidos}
          </DialogTitle>
          <DialogDescription>
            Sus turnos se rehacen hasta 8 semanas por delante. Los días cambiados a mano no se tocan.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit(enviar)} className="grid gap-5">
          {elLunesTrabaja && (
            <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={copiarElLunes}>
              <Copy aria-hidden="true" />
              Copiar el lunes a los demás días que trabaja
            </Button>
          )}
          {DIAS_DE_LA_SEMANA.map((dia, i) => (
            <fieldset key={dia.clave} className="grid gap-2 border-t pt-3">
              <legend className="float-left mb-1 font-semibold">{dia.nombre}</legend>
              <div className="clear-both">
                <TramosDelDia
                  control={control}
                  register={register}
                  errors={errors}
                  nombre={`dias.${i}.tramos`}
                  dia={dia.nombre.toLowerCase()}
                  sinTramos="Libre"
                />
              </div>
            </fieldset>
          ))}
          {errors.root?.servidor && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errors.root.servidor.message}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Guardando…" : "Guardar horario"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
