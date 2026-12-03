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

// Los campos obligatorios ya los exige el navegador ("required"); aquí, además, que las
// dos contraseñas coincidan.
const esquema = z
  .object({
    nombre: z.string().min(1),
    apellidos: z.string().min(1),
    email: z.string().min(1),
    telefono: z.string().min(1),
    password: z.string().min(1),
    confirmPassword: z.string().min(1),
  })
  .refine((datos) => datos.password === datos.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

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

  // Si el usuario ya está logueado, lo redirigimos para que no vea esta página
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
  const error = errors.confirmPassword?.message || errors.root?.servidor?.message;


  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Crear una Cuenta</CardTitle>
            <CardDescription>
              Introduce tus datos para registrarte en SindiNails.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit(registrarse)}>
            <CardContent className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2"><Label htmlFor="nombre">Nombre</Label><Input id="nombre" required {...campo("nombre")} /></div>
                <div className="grid gap-2"><Label htmlFor="apellidos">Apellidos</Label><Input id="apellidos" required {...campo("apellidos")} /></div>
              </div>
              <div className="grid gap-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required {...campo("email")} /></div>
              <div className="grid gap-2"><Label htmlFor="telefono">Teléfono</Label><Input id="telefono" type="tel" required {...campo("telefono")} /></div>
              <div className="grid gap-2"><Label htmlFor="password">Contraseña</Label><Input id="password" type="password" required {...campo("password")} /></div>
              <div className="grid gap-2"><Label htmlFor="confirmPassword">Confirmar Contraseña</Label><Input id="confirmPassword" type="password" required {...campo("confirmPassword")} /></div>
              {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            </CardContent>
            <CardFooter className="flex flex-col">
              <Button className="w-full bg-cyan-600 hover:bg-cyan-700" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creando cuenta..." : "Registrarse"}
              </Button>
              <div className="mt-4 text-center text-sm">
                ¿Ya tienes una cuenta?{" "}
                <Link to="/login" state={{ desde }} className="underline">
                  Inicia sesión
                </Link>
              </div>
            </CardFooter>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}