import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Campo, CampoContrasena } from "@/components/formulario/Campo";
import PaginaDeAcceso from "@/components/formulario/PaginaDeAcceso";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";

import foto from "../../assets/imgCarrusel/imagen3.webp";

const esquema = z.object({
  email: z.string().min(1, "Escribe tu email."),
  password: z.string().min(1, "Escribe tu contraseña."),
});

const enlace = "rounded-sm font-semibold text-primary underline-offset-4 hover:underline";

export default function Login() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquema),
    reValidateMode: "onSubmit",
    defaultValues: { email: "", password: "" },
  });
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  // La página privada que se pedía (la deja ProtectedRoute); sin ella, el panel.
  const desde = useLocation().state?.desde;
  const destino = desde ?? "/dashboard";

  useEffect(() => {
    if (isAuthenticated) {
      navigate(destino, { replace: true });
    }
  }, [isAuthenticated, navigate, destino]);

  const entrar = async ({ email, password }) => {
    try {
      await login(email, password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError("root.servidor", {
        message:
          err.response?.data?.message ||
          "Error al iniciar sesión. Revisa tus credenciales o inténtalo más tarde.",
      });
    }
  };
  const errorDelServidor = errors.root?.servidor?.message;

  return (
    <PaginaDeAcceso
      titulo="Inicia sesión"
      intro="Entra para reservar tus citas y ver las que tienes."
      desde={desde}
      foto={foto}
      altFoto="Uñas almendradas en azul grisáceo con anillos de flores"
    >
      {/* noValidate: los avisos los da el formulario, en español y junto a cada campo. */}
      <form onSubmit={handleSubmit(entrar)} noValidate className="grid gap-5">
        <Campo
          id="email"
          etiqueta="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          error={errors.email?.message}
          {...register("email")}
        />
        <CampoContrasena
          id="password"
          etiqueta="Contraseña"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        {errorDelServidor && (
          <p role="alert" className="font-semibold text-destructive">
            {errorDelServidor}
          </p>
        )}
        <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting ? "Entrando…" : "Iniciar sesión"}
        </Button>
      </form>
      <p className="mt-6">
        ¿Todavía no tienes cuenta?{" "}
        <Link to="/registro" state={{ desde }} className={enlace}>
          Regístrate
        </Link>
      </p>
    </PaginaDeAcceso>
  );
}
