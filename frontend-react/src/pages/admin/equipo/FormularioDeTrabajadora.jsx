import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { COLORES_DE_TRABAJADORA } from "@/lib/coloresDeTrabajadora";
import { cn } from "@/lib/utils";
import { actualizarTrabajadora, crearTrabajadora } from "@/services/trabajadoras";

const esquema = z.object({
  nombre: z.string().trim().min(1, "Escribe el nombre."),
  apellidos: z.string().trim().min(1, "Escribe los apellidos."),
  activo: z.boolean(),
  color: z.string(),
  servicios: z.array(z.number()),
});

const enLista = new Intl.ListFormat("es", { type: "conjunction" });

// El primer color de la paleta que no tiene nadie (si todos están cogidos, el primero).
const colorLibre = (equipo) =>
  (COLORES_DE_TRABAJADORA.find((c) => !equipo.some((t) => t.color === c.clave)) ?? COLORES_DE_TRABAJADORA[0]).clave;

// Crear una trabajadora o editarla: sus datos, su color en la agenda, si puede recibir citas y qué servicios hace
// (por categoría). Una nueva empieza activa, haciendo todos los servicios y con un color que no tiene nadie.
// El backend sustituye todos los campos al editar: los servicios que no salen aquí (sin categoría) se conservan.
export default function FormularioDeTrabajadora({ trabajadora, equipo, servicios, catalogo, onGuardada, onCerrar }) {
  const editando = Boolean(trabajadora);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: trabajadora?.nombre ?? "",
      apellidos: trabajadora?.apellidos ?? "",
      activo: trabajadora?.activo ?? true,
      color: trabajadora?.color ?? colorLibre(equipo),
      servicios: trabajadora?.servicios ?? servicios.map((s) => s.id),
    },
  });

  // Quién más tiene cada color (los colores se pueden repetir).
  const otrasCon = (clave) =>
    equipo.filter((t) => t.color === clave && t.id !== trabajadora?.id).map((t) => t.nombre);

  // El color elegido, también en texto: el color solo no basta para saber cuál es.
  const elegido = COLORES_DE_TRABAJADORA.find((c) => c.clave === watch("color"));
  const conElElegido = elegido ? otrasCon(elegido.clave) : [];

  const marcarCategoria = (deLaCategoria, marcar) => {
    const ids = deLaCategoria.map((s) => s.id);
    const resto = getValues("servicios").filter((id) => !ids.includes(id));
    setValue("servicios", marcar ? [...resto, ...ids] : resto);
  };

  const guardar = async (v) => {
    const datos = {
      nombre: v.nombre.trim(),
      apellidos: v.apellidos.trim(),
      activo: v.activo,
      color: v.color,
      servicios: v.servicios,
    };
    try {
      await (editando ? actualizarTrabajadora(trabajadora.id, datos) : crearTrabajadora(datos));
      onGuardada(editando ? "Cambios guardados." : "Trabajadora creada.");
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudo guardar la trabajadora." });
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {editando ? `Editar «${trabajadora.nombre} ${trabajadora.apellidos}»` : "Nueva trabajadora"}
          </DialogTitle>
          <DialogDescription>
            Las clientas solo pueden reservar con ella los servicios que tenga marcados.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit(guardar)} className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="trabajadora-nombre"
              etiqueta="Nombre"
              autoComplete="off"
              error={errors.nombre?.message}
              {...register("nombre")}
            />
            <Campo
              id="trabajadora-apellidos"
              etiqueta="Apellidos"
              autoComplete="off"
              error={errors.apellidos?.message}
              {...register("apellidos")}
            />
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Color en la agenda</legend>
            <div className="flex flex-wrap gap-2">
              {COLORES_DE_TRABAJADORA.map((c) => {
                const otras = otrasCon(c.clave);
                return (
                  <label key={c.clave} className="relative cursor-pointer" title={c.nombre}>
                    <input type="radio" value={c.clave} className="peer sr-only" {...register("color")} />
                    <span className="sr-only">
                      {c.nombre}
                      {otras.length > 0 && `, lo tiene ${enLista.format(otras)}`}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-11 place-items-center rounded-full border-2 border-transparent ring-offset-2 ring-offset-background transition-shadow peer-checked:border-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                      )}
                    >
                      <span className={cn("size-8 rounded-full", c.fondo)} />
                    </span>
                    {otras.length > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-background text-[0.65rem] font-semibold text-muted-foreground ring-1 ring-border"
                      >
                        {otras[0].charAt(0)}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
            {elegido && (
              <p aria-hidden="true" className="text-sm text-muted-foreground">
                {elegido.nombre}
                {conElElegido.length > 0 && `: también lo tiene ${enLista.format(conElElegido)}`}
              </p>
            )}
          </fieldset>

          <Controller
            name="activo"
            control={control}
            render={({ field }) => (
              <label
                htmlFor="trabajadora-activa"
                className="flex cursor-pointer items-start justify-between gap-4 rounded-lg bg-secondary p-4"
              >
                <span className="grid gap-1">
                  <span id="trabajadora-activa-titulo" className="text-sm font-medium leading-none">
                    Puede recibir citas
                  </span>
                  <span id="trabajadora-activa-ayuda" className="text-sm text-muted-foreground">
                    Si lo apagas, no sale para reservar y no tiene huecos en la agenda. Sus citas se quedan.
                  </span>
                </span>
                <Switch
                  id="trabajadora-activa"
                  aria-labelledby="trabajadora-activa-titulo"
                  aria-describedby="trabajadora-activa-ayuda"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </label>
            )}
          />

          <div className="grid gap-3">
            <p className="text-sm font-medium">Servicios que hace</p>
            <Controller
              name="servicios"
              control={control}
              render={({ field }) =>
                catalogo.map(({ categoria, servicios: deLaCategoria }) => (
                  <div
                    key={categoria.id}
                    role="group"
                    aria-labelledby={`categoria-${categoria.id}`}
                    className="grid gap-2 border-t pt-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p id={`categoria-${categoria.id}`} className="font-display text-lg">
                        {categoria.nombre}
                      </p>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Todos los de ${categoria.nombre}`}
                          onClick={() => marcarCategoria(deLaCategoria, true)}
                        >
                          Todos
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Ninguno de ${categoria.nombre}`}
                          onClick={() => marcarCategoria(deLaCategoria, false)}
                        >
                          Ninguno
                        </Button>
                      </div>
                    </div>
                    <ul className="grid gap-x-4 sm:grid-cols-2">
                      {deLaCategoria.map((s) => (
                        <li key={s.id}>
                          <Label
                            htmlFor={`servicio-${s.id}`}
                            className="flex min-h-11 cursor-pointer items-center gap-3 font-normal"
                          >
                            <Checkbox
                              id={`servicio-${s.id}`}
                              checked={field.value.includes(s.id)}
                              onCheckedChange={(marcado) =>
                                field.onChange(
                                  marcado ? [...field.value, s.id] : field.value.filter((id) => id !== s.id),
                                )
                              }
                            />
                            <span className={cn("min-w-0 break-words", s.oculto && "text-muted-foreground")}>
                              {s.nombre}
                              {s.oculto && " (oculto)"}
                            </span>
                          </Label>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              }
            />
          </div>

          {errors.root && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errors.root.message}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onCerrar} disabled={isSubmitting}>
              Volver
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Guardando…" : editando ? "Guardar cambios" : "Crear trabajadora"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
