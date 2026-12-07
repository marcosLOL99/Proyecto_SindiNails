import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { actualizarServicio, borrarServicio, crearServicio } from "@/services/servicios";

// Euros con coma o punto y hasta dos decimales ("20", "25,50", "22.5").
const PRECIO = /^\d+([.,]\d{1,2})?$/;

const esquema = z.object({
  // 255: el tamaño de las columnas, como valida el backend.
  nombre: z.string().trim().min(1, "Escribe el nombre.").max(255, "El nombre no puede pasar de 255 caracteres."),
  descripcion: z.string().max(255, "La descripción no puede pasar de 255 caracteres."),
  precio: z.string().trim().regex(PRECIO, "Escribe el precio en euros, como 20 o 25,50."),
  duracionEnMinutos: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, "La duración es en minutos, al menos 1."),
  tipoServicioId: z.string().min(1, "Elige una categoría."),
  oculto: z.boolean(),
});

// Radix Select avisa con "" al montarse con un valor (vaciaría la categoría elegida): solo cuenta una elección real.
const soloEleccionReal = (onChange) => (valor) => valor && onChange(valor);

// Crear un servicio (en la categoría desde la que se añade) o editarlo: sus datos, su categoría y si las clientas
// lo ven. Editar también deja borrarlo, tras confirmarlo; el backend no borra un servicio con citas.
export default function FormularioDeServicio({ servicio, categoriaId, categorias, onGuardado, onCerrar }) {
  const editando = Boolean(servicio);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: servicio?.nombre ?? "",
      descripcion: servicio?.descripcion ?? "",
      precio: servicio ? String(servicio.precio).replace(".", ",") : "",
      duracionEnMinutos: servicio ? String(servicio.duracionEnMinutos) : "",
      tipoServicioId: String(servicio?.tipoServicio.id ?? categoriaId ?? ""),
      oculto: servicio?.oculto ?? false,
    },
  });
  const [borrando, setBorrando] = useState(false);
  const [errorAlBorrar, setErrorAlBorrar] = useState(null);

  const guardar = async (v) => {
    const datos = {
      nombre: v.nombre.trim(),
      descripcion: v.descripcion,
      precio: Number(v.precio.replace(",", ".")),
      duracionEnMinutos: Number(v.duracionEnMinutos),
      tipoServicioId: Number(v.tipoServicioId),
      oculto: v.oculto,
    };
    try {
      await (editando ? actualizarServicio(servicio.id, datos) : crearServicio(datos));
      onGuardado(editando ? "Servicio guardado." : "Servicio creado.");
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudo guardar el servicio." });
    }
  };

  const borrar = async () => {
    setErrorAlBorrar(null);
    try {
      await borrarServicio(servicio.id);
      onGuardado("Servicio borrado.");
    } catch (e) {
      setErrorAlBorrar(e.response?.data?.message || "No se pudo borrar el servicio.");
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {editando ? `Editar «${servicio.nombre}»` : "Nuevo servicio"}
          </DialogTitle>
          <DialogDescription>Así sale en la web y al reservar, si las clientas pueden verlo.</DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit(guardar)} className="grid gap-4">
          <Campo id="servicio-nombre" etiqueta="Nombre" autoComplete="off" error={errors.nombre?.message} {...register("nombre")} />
          <div className="grid gap-2">
            <Label htmlFor="servicio-descripcion">Descripción (opcional)</Label>
            <Textarea
              id="servicio-descripcion"
              rows={3}
              aria-invalid={errors.descripcion ? true : undefined}
              aria-describedby={errors.descripcion ? "servicio-descripcion-error" : undefined}
              {...register("descripcion")}
            />
            {errors.descripcion && (
              <p id="servicio-descripcion-error" className="text-sm font-semibold text-destructive">
                {errors.descripcion.message}
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="servicio-precio"
              etiqueta="Precio (€)"
              inputMode="decimal"
              autoComplete="off"
              error={errors.precio?.message}
              {...register("precio")}
            />
            <Campo
              id="servicio-duracion"
              etiqueta="Duración (min)"
              inputMode="numeric"
              autoComplete="off"
              error={errors.duracionEnMinutos?.message}
              {...register("duracionEnMinutos")}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="servicio-categoria">Categoría</Label>
            <Controller
              name="tipoServicioId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={soloEleccionReal(field.onChange)}>
                  <SelectTrigger
                    id="servicio-categoria"
                    aria-invalid={errors.tipoServicioId ? true : undefined}
                    aria-describedby={errors.tipoServicioId ? "servicio-categoria-error" : undefined}
                  >
                    <SelectValue placeholder="Elige una categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    {categorias.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.tipoServicioId && (
              <p id="servicio-categoria-error" className="text-sm font-semibold text-destructive">
                {errors.tipoServicioId.message}
              </p>
            )}
          </div>

          <Controller
            name="oculto"
            control={control}
            render={({ field }) => (
              // Toda la fila es la etiqueta: pulsar en cualquier parte cambia el interruptor. Su nombre es solo el
              // título (aria-labelledby); la explicación va como descripción.
              <label
                htmlFor="servicio-visible"
                className="flex cursor-pointer items-start justify-between gap-4 rounded-lg bg-secondary p-4"
              >
                <span className="grid gap-1">
                  <span id="servicio-visible-titulo" className="text-sm font-medium leading-none">
                    Se puede reservar en la web
                  </span>
                  <span id="servicio-visible-ayuda" className="text-sm text-muted-foreground">
                    Si lo apagas, no sale en la web ni se puede reservar. Desde la agenda se puede seguir dando.
                  </span>
                </span>
                <Switch
                  id="servicio-visible"
                  aria-labelledby="servicio-visible-titulo"
                  aria-describedby="servicio-visible-ayuda"
                  checked={!field.value}
                  onCheckedChange={(visible) => field.onChange(!visible)}
                />
              </label>
            )}
          />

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
              {isSubmitting ? "Guardando…" : editando ? "Guardar cambios" : "Crear servicio"}
            </Button>
          </div>
        </form>

        {editando && (
          <div className="grid gap-3 border-t pt-4">
            {borrando ? (
              <div className="grid gap-3 rounded-lg bg-secondary p-4">
                <p className="text-sm">
                  Se borra para siempre. Un servicio con citas no se puede borrar: apaga «Se puede reservar en la web»
                  para que las clientas dejen de verlo.
                </p>
                {errorAlBorrar && (
                  <p role="alert" className="text-sm font-semibold text-destructive">
                    {errorAlBorrar}
                  </p>
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button variant="ghost" onClick={() => setBorrando(false)}>
                    Volver
                  </Button>
                  <Button variant="destructive" onClick={borrar}>
                    Sí, borrar servicio
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" className="justify-self-start text-destructive" onClick={() => setBorrando(true)}>
                Borrar servicio
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
