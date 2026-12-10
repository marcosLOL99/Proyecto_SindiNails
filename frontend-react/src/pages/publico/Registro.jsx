import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Campo, CampoContrasena } from "@/components/formulario/Campo";
import PaginaDeAcceso from "@/components/formulario/PaginaDeAcceso";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";

import foto from "../../assets/imgCarrusel/imagen5.webp";

// Todos los campos son obligatorios (como en el backend), el email tiene que serlo y las
// dos contraseñas tienen que coincidir.
const esquema = z
  .object({
    nombre: z.string().min(1, "Escribe tu nombre."),
    apellidos: z.string().min(1, "Escribe tus apellidos."),
    email: z.string().min(1, "Escribe tu email.").email("Escribe un email válido."),
    telefono: z.string().min(1, "Escribe tu teléfono."),
    password: z.string().min(1, "Escribe una contraseña."),
    confirmPassword: z.string().min(1, "Repite la contraseña."),
  })
  .refine((datos) => datos.password === datos.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

const enlace = "rounded-sm font-semibold text-primary underline-offset-4 hover:underline";

export default function Registro() {
  const {
    register: campo,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    reValidateMode: "onSubmit",
    defaultValues: {
      nombre: "",
      apellidos: "",
      email: "",
      telefono: "",
      password: "",
      confirmPassword: "",
    },
  });
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  // La página privada que se pedía, si se llegó aquí desde el login; sin ella, el panel.
  const desde = useLocation().state?.desde;
  const destino = desde ?? "/dashboard";

  // Con la sesión ya iniciada, esta página no tiene nada que hacer.
  useEffect(() => {
    if (isAuthenticated) {
      navigate(destino, { replace: true });
    }
  }, [isAuthenticated, navigate, destino]);

  const registrarse = async ({ nombre, apellidos, email, telefono, password }) => {
    try {
      await register(nombre, apellidos, email, telefono, password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError("root.servidor", {
        message: err.response?.data?.message || "Error al registrar la cuenta. Inténtalo más tarde.",
      });
    }
  };
  const errorDelServidor = errors.root?.servidor?.message;

  return (
    <PaginaDeAcceso
      titulo="Crea tu cuenta"
      intro="Con tu cuenta reservas en un momento y tienes todas tus citas a mano."
      desde={desde}
      foto={foto}
      altFoto="Uñas largas en rosa palo con una uña de efecto nácar"
    >
      {/* noValidate: los avisos los da el formulario, en español y junto a cada campo. */}
      <form onSubmit={handleSubmit(registrarse)} noValidate className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Campo
            id="nombre"
            etiqueta="Nombre"
            autoComplete="given-name"
            error={errors.nombre?.message}
            {...campo("nombre")}
          />
          <Campo
            id="apellidos"
            etiqueta="Apellidos"
            autoComplete="family-name"
            error={errors.apellidos?.message}
            {...campo("apellidos")}
          />
        </div>
        <Campo
          id="email"
          etiqueta="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          error={errors.email?.message}
          {...campo("email")}
        />
        <Campo
          id="telefono"
          etiqueta="Teléfono"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          error={errors.telefono?.message}
          {...campo("telefono")}
        />
        <CampoContrasena
          id="password"
          etiqueta="Contraseña"
          autoComplete="new-password"
          error={errors.password?.message}
          {...campo("password")}
        />
        <CampoContrasena
          id="confirmPassword"
          etiqueta="Repite la contraseña"
          etiquetaMostrar="Mostrar la contraseña repetida"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...campo("confirmPassword")}
        />
        {errorDelServidor && (
          <p role="alert" className="font-semibold text-destructive">
            {errorDelServidor}
          </p>
        )}
        <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting ? "Creando tu cuenta…" : "Crear cuenta"}
        </Button>
      </form>
      <p className="mt-6">
        ¿Ya tienes una cuenta?{" "}
        <Link to="/login" state={{ desde }} className={enlace}>
          Inicia sesión
        </Link>
      </p>
    </PaginaDeAcceso>
  );
}
