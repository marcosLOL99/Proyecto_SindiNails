import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/context/useAuth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Campo } from "@/components/formulario/Campo";
import { Loader2 } from "lucide-react";

// Los tres campos son obligatorios, como en el registro. Si el backend rechaza los datos,
// su mensaje se muestra debajo del formulario.
const esquema = z.object({
  nombre: z.string().min(1, "Escribe tu nombre."),
  apellidos: z.string().min(1, "Escribe tus apellidos."),
  telefono: z.string().min(1, "Escribe tu teléfono."),
});

const datosDe = (user) => ({
  nombre: user?.nombre || "",
  apellidos: user?.apellidos || "",
  telefono: user?.telefono || "",
});

export default function EditProfileModal({ isOpen, onOpenChange }) {
  const { user, updateUser } = useAuth();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquema), defaultValues: datosDe(user) });

  // Cada vez que se abre, el formulario parte de los datos actuales de la usuaria.
  useEffect(() => {
    if (user) {
      reset(datosDe(user));
    }
  }, [user, isOpen, reset]);

  const guardar = async (datos) => {
    try {
      await updateUser(datos);
      onOpenChange(false);
    } catch (err) {
      setError("root.servidor", {
        message: err.response?.data?.message || "Error al actualizar el perfil.",
      });
    }
  };
  const error = errors.root?.servidor?.message;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] bg-white">
        <DialogHeader>
          <DialogTitle>Editar Perfil</DialogTitle>
          <DialogDescription>
            Realiza cambios en tu perfil aquí. Haz clic en guardar cuando hayas terminado.
          </DialogDescription>
        </DialogHeader>
        {/* noValidate: los avisos los da el formulario, en español y junto a cada campo. */}
        <form onSubmit={handleSubmit(guardar)} noValidate>
          <div className="grid gap-4 py-4">
            <Campo id="nombre" etiqueta="Nombre" autoComplete="given-name" error={errors.nombre?.message} {...register("nombre")} />
            <Campo id="apellidos" etiqueta="Apellidos" autoComplete="family-name" error={errors.apellidos?.message} {...register("apellidos")} />
            <Campo id="telefono" etiqueta="Teléfono" type="tel" autoComplete="tel" error={errors.telefono?.message} {...register("telefono")} />
            {error && <p className="col-span-4 text-sm font-medium text-destructive text-center">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className="bg-cyan-600 hover:bg-cyan-700">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar Cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

