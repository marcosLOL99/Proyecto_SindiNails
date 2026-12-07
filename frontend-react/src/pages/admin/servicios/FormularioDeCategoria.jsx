import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { crearCategoria, renombrarCategoria } from "@/services/servicios";

const esquema = z.object({
  // 255: el tamaño de la columna, como valida el backend.
  nombre: z.string().trim().min(1, "Escribe el nombre.").max(255, "El nombre no puede pasar de 255 caracteres."),
});

// Crear una categoría (va la última) o renombrar una que ya existe.
export default function FormularioDeCategoria({ categoria, onGuardada, onCerrar }) {
  const renombrando = Boolean(categoria);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquema), defaultValues: { nombre: categoria?.nombre ?? "" } });

  const guardar = async (datos) => {
    try {
      await (renombrando ? renombrarCategoria(categoria.id, datos) : crearCategoria(datos));
      onGuardada(renombrando ? "Categoría renombrada." : "Categoría creada.");
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudo guardar la categoría." });
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {renombrando ? `Renombrar «${categoria.nombre}»` : "Nueva categoría"}
          </DialogTitle>
          <DialogDescription>
            {renombrando
              ? "El nombre nuevo sale en la web y al reservar."
              : "Va la última. Después puedes moverla con «Ordenar»."}
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit(guardar)} className="grid gap-4">
          <Campo id="categoria-nombre" etiqueta="Nombre" autoComplete="off" error={errors.nombre?.message} {...register("nombre")} />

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
              {isSubmitting ? "Guardando…" : renombrando ? "Guardar" : "Crear categoría"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
