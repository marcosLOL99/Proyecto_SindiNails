import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "../context/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

// Sin validación en el cliente: la hace el backend, y su mensaje se muestra en el formulario.
const esquema = z.object({
  nombre: z.string(),
  apellidos: z.string(),
  telefono: z.string(),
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
        <form onSubmit={handleSubmit(guardar)}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="nombre" className="text-right">Nombre</Label>
              <Input id="nombre" {...register("nombre")} className="col-span-3" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="apellidos" className="text-right">Apellidos</Label>
              <Input id="apellidos" {...register("apellidos")} className="col-span-3" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="telefono" className="text-right">Teléfono</Label>
              <Input id="telefono" {...register("telefono")} className="col-span-3" />
            </div>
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

