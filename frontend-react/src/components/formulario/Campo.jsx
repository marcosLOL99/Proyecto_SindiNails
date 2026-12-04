import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Campos de formulario con su etiqueta y su error. El error va debajo del campo y queda
// unido a él (aria-describedby), así el lector de pantalla lo lee al llegar al campo.
// Se usan con react-hook-form: {...register("email")} pasa el nombre, los eventos y el ref.

function ErrorDelCampo({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm font-semibold text-destructive">
      {children}
    </p>
  );
}

const atributosDeError = (id, error) =>
  error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};

export const Campo = forwardRef(function Campo({ id, etiqueta, error, className, ...props }, ref) {
  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} ref={ref} {...atributosDeError(id, error)} {...props} />
      <ErrorDelCampo id={`${id}-error`}>{error}</ErrorDelCampo>
    </div>
  );
});

// Contraseña con un botón para verla mientras se escribe (útil en el móvil). Si hay dos en
// el mismo formulario, cada botón necesita su nombre: `etiquetaMostrar`.
export const CampoContrasena = forwardRef(function CampoContrasena(
  { id, etiqueta, error, etiquetaMostrar = "Mostrar contraseña", className, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const Icono = visible ? EyeOff : Eye;

  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="relative">
        <Input
          id={id}
          ref={ref}
          type={visible ? "text" : "password"}
          className="pr-12"
          {...atributosDeError(id, error)}
          {...props}
        />
        <button
          type="button"
          aria-label={etiquetaMostrar}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icono aria-hidden="true" className="size-5" />
        </button>
      </div>
      <ErrorDelCampo id={`${id}-error`}>{error}</ErrorDelCampo>
    </div>
  );
});
