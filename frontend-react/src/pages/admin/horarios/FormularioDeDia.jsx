import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aTramosDeLaApi, aTramosDelFormulario, esquemaDeTramos } from "@/lib/horarios";

import TramosDelDia from "./TramosDelDia";

const esquema = z.object({ tramos: esquemaDeTramos });

// Cambia un día a mano. `diaLargo` es "viernes 18 de enero". `guardar` lanza el error del backend.
export default function FormularioDeDia({ dia, diaLargo, guardar, onCerrar }) {
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquema), defaultValues: { tramos: aTramosDelFormulario(dia.tramos) } });
  const tramos = useWatch({ control, name: "tramos" });

  const enviar = async (valores) => {
    try {
      await guardar(dia.fecha, aTramosDeLaApi(valores.tramos));
      toast.success("Día cambiado.");
      onCerrar();
    } catch (error) {
      setError("root.servidor", { message: error.response?.data?.message ?? "No se pudo cambiar el día." });
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>Cambiar el {diaLargo}</DialogTitle>
          <DialogDescription>Solo este día: su horario habitual no lo tocará hasta que vuelvas a él.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit(enviar)} className="grid gap-4">
          <TramosDelDia
            control={control}
            register={register}
            errors={errors}
            nombre="tramos"
            dia={diaLargo}
            sinTramos="Ese día no trabaja."
          />
          {tramos.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() => setValue("tramos", [])}
            >
              No trabaja ese día
            </Button>
          )}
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
              {isSubmitting ? "Guardando…" : "Guardar día"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
