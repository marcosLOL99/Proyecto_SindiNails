import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAXIMO_DE_NOTAS } from "@/lib/clientas";
import { actualizarClienta, borrarClienta, crearClienta } from "@/services/clientas";

import { nombreCompleto } from "../agenda/textos";

const esquema = z.object({
  nombre: z.string().trim().min(1, "Escribe el nombre."),
  apellidos: z.string().trim(),
  telefono: z.string().trim().min(1, "Escribe el teléfono."),
  email: z
    .string()
    .trim()
    .refine((email) => email === "" || z.email().safeParse(email).success, "El email no es válido."),
  notas: z.string().max(MAXIMO_DE_NOTAS, `Las notas no pueden pasar de ${MAXIMO_DE_NOTAS} caracteres.`),
});

// Dar de alta a una clienta (sin cuenta: el salón no le pone contraseña) o editar sus datos. Al editar, las notas
// no se tocan aquí (se editan en la ficha), pero se envían tal cual: el backend sustituye todos los campos.
// Editar también deja borrarla, tras confirmarlo; el backend no borra a una clienta con citas.
export default function FormularioDeClienta({ clienta, onGuardada, onBorrada, onCerrar }) {
  const editando = Boolean(clienta);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: clienta?.nombre ?? "",
      apellidos: clienta?.apellidos ?? "",
      telefono: clienta?.telefono ?? "",
      email: clienta?.email ?? "",
      notas: clienta?.notas ?? "",
    },
  });
  const [borrando, setBorrando] = useState(false);
  const [errorAlBorrar, setErrorAlBorrar] = useState(null);

  const guardar = async (datos) => {
    try {
      const guardada = editando ? await actualizarClienta(clienta.id, datos) : await crearClienta(datos);
      onGuardada(guardada);
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudo guardar la clienta." });
    }
  };

  const borrar = async () => {
    setErrorAlBorrar(null);
    try {
      await borrarClienta(clienta.id);
      onBorrada();
    } catch (e) {
      setErrorAlBorrar(e.response?.data?.message || "No se pudo borrar la clienta.");
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {editando ? `Editar a ${nombreCompleto(clienta)}` : "Nueva clienta"}
          </DialogTitle>
          <DialogDescription>
            {editando
              ? "Sus datos de contacto. Las notas internas se editan en su ficha."
              : "Sin cuenta en la web: si después se registra con este email, su ficha se completa."}
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit(guardar)} className="grid gap-4">
          <Campo id="clienta-nombre" etiqueta="Nombre" autoComplete="off" error={errors.nombre?.message} {...register("nombre")} />
          <Campo id="clienta-apellidos" etiqueta="Apellidos (opcional)" autoComplete="off" {...register("apellidos")} />
          <Campo
            id="clienta-telefono"
            etiqueta="Teléfono"
            type="tel"
            autoComplete="off"
            error={errors.telefono?.message}
            {...register("telefono")}
          />
          <Campo
            id="clienta-email"
            etiqueta="Email (opcional)"
            type="email"
            autoComplete="off"
            error={errors.email?.message}
            {...register("email")}
          />
          {!editando && (
            <div className="grid gap-2">
              <Label htmlFor="clienta-notas">Notas internas (opcional)</Label>
              <Textarea
                id="clienta-notas"
                rows={3}
                aria-invalid={errors.notas ? true : undefined}
                aria-describedby={errors.notas ? "clienta-notas-error" : undefined}
                {...register("notas")}
              />
              {errors.notas && (
                <p id="clienta-notas-error" className="text-sm font-semibold text-destructive">
                  {errors.notas.message}
                </p>
              )}
            </div>
          )}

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
              {isSubmitting ? "Guardando…" : editando ? "Guardar cambios" : "Dar de alta"}
            </Button>
          </div>
        </form>

        {editando && (
          <div className="grid gap-3 border-t pt-4">
            {borrando ? (
              <div className="grid gap-3 rounded-lg bg-secondary p-4">
                <p className="text-sm">
                  Se borra para siempre. Solo se puede borrar a una clienta sin citas: las suyas son su historial.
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
                    Sí, borrar clienta
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" className="justify-self-start text-destructive" onClick={() => setBorrando(true)}>
                Borrar clienta
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
