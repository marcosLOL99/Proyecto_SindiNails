import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Igual que los "required" del formulario: el navegador ya no deja enviarlo vacío.
const esquema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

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
  const error = errors.root?.servidor?.message;

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm"
      >
        <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Iniciar Sesión</CardTitle>
          <CardDescription>
            Ingresa tu email y contraseña para acceder a tu cuenta.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(entrar)}>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="tu@email.com" required {...register("email")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" required {...register("password")} />
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </CardContent>
          <CardFooter className="flex flex-col">
            <Button className="w-full bg-cyan-600 hover:bg-cyan-700" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Iniciando..." : "Iniciar Sesión"}
            </Button>
            <div className="mt-4 text-center text-sm">
              ¿No tienes una cuenta?{" "}
              <Link to="/registro" state={{ desde }} className="underline">
                Regístrate
              </Link>
            </div>
          </CardFooter>
        </form>
        </Card>
      </motion.div>
    </div>
  );
}