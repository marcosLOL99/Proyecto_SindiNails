import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDays, format, parseISO } from "date-fns";
import { toast } from "sonner";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { colorDe } from "@/lib/coloresDeTrabajadora";
import { cn } from "@/lib/utils";

const SALON = "salon";

const esquema = z
  .object({
    quien: z.string({ message: "Elige quién falta." }).min(1, "Elige quién falta."),
    todoElDia: z.boolean(),
    desde: z.string().min(1, "Elige el primer día."),
    hasta: z.string().min(1, "Elige el último día."),
    horaInicio: z.string(),
    horaFin: z.string(),
    motivo: z.string().trim().min(1, "Escribe el motivo.").max(255, "Como mucho 255 caracteres."),
  })
  // `when`: se comprueban aunque falten quién o el motivo, para avisar de todo a la vez.
  .refine((v) => v.todoElDia || v.horaInicio, { path: ["horaInicio"], message: "Pon la hora de inicio.", when: () => true })
  .refine((v) => v.todoElDia || v.horaFin, { path: ["horaFin"], message: "Pon la hora de fin.", when: () => true })
  .refine(
    (v) =>
      !v.desde || !v.hasta || (v.todoElDia ? v.hasta >= v.desde : `${v.hasta}T${v.horaFin}` > `${v.desde}T${v.horaInicio}`),
    { path: ["hasta"], message: "Tiene que acabar después de empezar.", when: () => true },
  );

const marca =
  "flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold transition-colors hover:bg-secondary peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2";

// Una ausencia de una trabajadora que puede recibir citas o un cierre de todo el salón: días enteros (de 00:00 a
// 00:00 del día siguiente al último) o unas horas. `crear` lanza el error del backend (409 si deja citas fuera).
export default function FormularioDeAusencia({ equipo, crear, onCerrar }) {
  const hoy = format(new Date(), "yyyy-MM-dd");
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: { quien: "", todoElDia: true, desde: hoy, hasta: hoy, horaInicio: "10:00", horaFin: "14:00", motivo: "" },
  });
  const todoElDia = useWatch({ control, name: "todoElDia" });

  const enviar = async (v) => {
    const delSalon = v.quien === SALON;
    try {
      await crear({
        tipo: delSalon ? "GLOBAL" : "TRABAJADOR",
        trabajadorId: delSalon ? null : Number(v.quien),
        fechaHoraInicio: `${v.desde}T${v.todoElDia ? "00:00" : v.horaInicio}:00`,
        fechaHoraFin: v.todoElDia
          ? `${format(addDays(parseISO(v.hasta), 1), "yyyy-MM-dd")}T00:00:00`
          : `${v.hasta}T${v.horaFin}:00`,
        motivo: v.motivo.trim(),
      });
      toast.success(delSalon ? "Cierre guardado." : "Ausencia guardada.");
      onCerrar();
    } catch (error) {
      setError("root.servidor", { message: error.response?.data?.message ?? "No se pudo guardar la ausencia." });
    }
  };

  const opciones = [{ valor: SALON, nombre: "Todo el salón" }, ...equipo.map((t) => ({ valor: String(t.id), nombre: `${t.nombre} ${t.apellidos}`, t }))];

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>Nueva ausencia</DialogTitle>
          <DialogDescription>En esas horas no se podrá reservar con ella (o en todo el salón).</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit(enviar)} className="grid gap-5">
          <fieldset aria-describedby={errors.quien ? "ausencia-quien-error" : undefined} className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Quién falta</legend>
            <div className="flex flex-wrap gap-2">
              {opciones.map((o) => (
                <label key={o.valor} className="cursor-pointer">
                  <input type="radio" value={o.valor} className="peer sr-only" {...register("quien")} />
                  <span className={marca}>
                    {o.t && <span aria-hidden="true" className={cn("size-2.5 rounded-full", colorDe(o.t).fondo)} />}
                    {o.nombre}
                  </span>
                </label>
              ))}
            </div>
            {errors.quien && (
              <p id="ausencia-quien-error" className="text-sm font-semibold text-destructive">
                {errors.quien.message}
              </p>
            )}
          </fieldset>

          <Controller
            name="todoElDia"
            control={control}
            render={({ field }) => (
              <label htmlFor="ausencia-todo-el-dia" className="flex cursor-pointer items-center justify-between gap-4 rounded-lg bg-secondary p-4">
                <span id="ausencia-todo-el-dia-titulo" className="text-sm font-medium">
                  Todo el día
                </span>
                <Switch
                  id="ausencia-todo-el-dia"
                  aria-labelledby="ausencia-todo-el-dia-titulo"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </label>
            )}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="ausencia-desde" type="date" etiqueta="Desde" error={errors.desde?.message} {...register("desde")} />
            {!todoElDia && (
              <Campo
                id="ausencia-hora-inicio"
                type="time"
                etiqueta="Hora de inicio"
                error={errors.horaInicio?.message}
                {...register("horaInicio")}
              />
            )}
            <Campo id="ausencia-hasta" type="date" etiqueta="Hasta" error={errors.hasta?.message} {...register("hasta")} />
            {!todoElDia && (
              <Campo
                id="ausencia-hora-fin"
                type="time"
                etiqueta="Hora de fin"
                error={errors.horaFin?.message}
                {...register("horaFin")}
              />
            )}
          </div>

          <Campo
            id="ausencia-motivo"
            etiqueta="Motivo"
            placeholder="Vacaciones, médico, festivo…"
            autoComplete="off"
            error={errors.motivo?.message}
            {...register("motivo")}
          />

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
              {isSubmitting ? "Guardando…" : "Guardar ausencia"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
