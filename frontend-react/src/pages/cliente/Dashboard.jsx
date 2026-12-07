import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format, isThisYear, parseISO } from "date-fns";
import { es } from "date-fns/locale";

import { useAuth } from "@/context/useAuth";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import EditProfileModal from "@/components/EditProfileModal";
import { datosDelSalon } from "@/lib/datosDelSalon";
import { cn } from "@/lib/utils";
import { sePuedeCancelar, useMisCitas } from "./useMisCitas";

// El área de la clienta (dirección "Trazo", ver DISENO.md): su próxima cita destacada sobre
// lila, las siguientes y el historial en filas con líneas finas, y sus datos al lado.

const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const inicio = (cita) => parseISO(cita.fechaHoraInicio);
const hora = (fecha) => format(fecha, "HH:mm");
// El año solo se dice si la cita es de otro año.
const conAno = (fecha, patron) => (isThisYear(fecha) ? patron : `${patron} 'de' yyyy`);
// "Jueves, 10 de diciembre" o "Viernes, 14 de diciembre de 2029".
const diaDe = (cita) =>
  conMayuscula(format(inicio(cita), conAno(inicio(cita), "EEEE, d 'de' MMMM"), { locale: es }));
// "del jueves 10 de diciembre a las 12:15": para nombrar la cita en botones y avisos.
const cuandoEs = (cita) =>
  format(inicio(cita), `${conAno(inicio(cita), "'del' EEEE d 'de' MMMM")} 'a las' HH:mm`, { locale: es });

function Cancelar({ cita, onCancelar }) {
  // Una cita ya pagada tampoco se cancela desde aquí (el backend lo rechaza): se habla con el salón.
  if (cita.cobro || !sePuedeCancelar(cita)) {
    return (
      <p className="text-sm text-muted-foreground">
        {cita.cobro ? "Ya está pagada" : "Quedan menos de 12 horas"}: para cambiarla, llámanos al{" "}
        <a href={datosDelSalon.telefono.enlace} className="font-semibold text-primary underline-offset-4 hover:underline">
          {datosDelSalon.telefono.texto}
        </a>
      </p>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="link"
          // Empieza por el texto visible, para que quien usa control por voz pueda decir "Cancelar cita".
          aria-label={`Cancelar cita ${cuandoEs(cita)}`}
          className="h-11 px-0 text-destructive"
        >
          Cancelar cita
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Cancelar tu cita {cuandoEs(cita)}?</AlertDialogTitle>
          <AlertDialogDescription>
            {cita.servicio.nombre} con {cita.trabajador.nombre}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {/* En el móvil, "Mantener la cita" arriba: lo que no borra nada, más a mano. */}
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
          <AlertDialogCancel>Mantener la cita</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onCancelar(cita)}
            className={buttonVariants({ variant: "destructive" })}
          >
            Cancelar la cita
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ProximaCita({ cita, onCancelar }) {
  return (
    <div className="rounded-lg bg-secondary p-6 sm:p-8">
      <p className="font-display text-3xl font-medium">{diaDe(cita)}</p>
      <p className="mt-1 font-display text-5xl font-medium tabular-nums">{hora(inicio(cita))}</p>
      <p className="mt-5 break-words text-lg font-semibold">{cita.servicio.nombre}</p>
      <p className="text-muted-foreground">
        con {cita.trabajador.nombre}, hasta las {hora(parseISO(cita.fechaHoraFin))}
      </p>
      <div className="mt-4">
        <Cancelar cita={cita} onCancelar={onCancelar} />
      </div>
    </div>
  );
}

// Una cita en una lista con líneas finas: cuándo, qué y con quién, y lo que se puede hacer.
function FilaDeCita({ cita, children, apagada = false }) {
  return (
    <li className={cn("grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_1fr]", apagada && "text-muted-foreground")}>
      <p className="tabular-nums">
        {diaDe(cita)}
        <span className="block">{hora(inicio(cita))}</span>
      </p>
      <div className="min-w-0">
        <p className={cn("break-words font-semibold", !apagada && "text-foreground")}>{cita.servicio.nombre}</p>
        <p>con {cita.trabajador.nombre}</p>
        {children}
      </div>
    </li>
  );
}

function Seccion({ id, titulo, children, className }) {
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="font-display text-3xl font-medium">
        {titulo}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

// El resultado de cancelar. Recibe el foco al aparecer: el botón que se pulsó puede haber
// desaparecido (la cita pasa al historial) y así el teclado y el lector de pantalla no se pierden.
function Aviso({ aviso }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
  }, [aviso]);
  const esError = aviso.tipo === "error";
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role={esError ? "alert" : "status"}
      className={cn("mb-4 font-semibold focus:outline-none", esError && "text-destructive")}
    >
      {aviso.texto}
    </p>
  );
}

function MisCitas({ proximasCitas, historialCitas, aviso, onCancelar }) {
  const sinCitas = proximasCitas.length === 0 && historialCitas.length === 0;
  const [proxima, ...masAdelante] = proximasCitas;
  return (
    <>
      <Seccion id="tu-proxima-cita" titulo="Tu próxima cita">
        {aviso && <Aviso aviso={aviso} />}
        {proxima ? (
          <ProximaCita cita={proxima} onCancelar={onCancelar} />
        ) : (
          <EstadoVacio
            titulo={sinCitas ? "Todavía no tienes citas" : "No tienes citas pendientes"}
            accion={
              <Button asChild>
                <Link to="/servicios">Reservar cita</Link>
              </Button>
            }
            className="items-start py-4 text-left"
          />
        )}
        {masAdelante.length > 0 && (
          <>
            <h3 className="mt-10 text-lg font-semibold">Más adelante</h3>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {masAdelante.map((cita) => (
                <FilaDeCita key={cita.id} cita={cita}>
                  <div className="mt-1">
                    <Cancelar cita={cita} onCancelar={onCancelar} />
                  </div>
                </FilaDeCita>
              ))}
            </ul>
          </>
        )}
      </Seccion>

      <Seccion id="historial" titulo="Historial" className="mt-16">
        {historialCitas.length > 0 ? (
          <ul className="divide-y divide-border border-y border-border">
            {historialCitas.map((cita) => (
              <FilaDeCita key={cita.id} cita={cita} apagada>
                {cita.estado === "CANCELADA" && <p className="font-semibold">Cancelada</p>}
              </FilaDeCita>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Aquí aparecerán tus citas completadas.</p>
        )}
      </Seccion>
    </>
  );
}

function MisDatos({ usuaria, onEditar }) {
  const filas = [
    ["Nombre", `${usuaria.nombre} ${usuaria.apellidos}`],
    ["Email", usuaria.email],
    ["Teléfono", usuaria.telefono],
  ];
  return (
    <Seccion id="mis-datos" titulo="Mis datos" className="mt-16 lg:mt-0">
      <dl className="divide-y divide-border border-y border-border">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="py-3">
            <dt className="text-sm text-muted-foreground">{etiqueta}</dt>
            <dd className="break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      <Button variant="outline" onClick={onEditar} className="mt-5">
        Editar mis datos
      </Button>
    </Seccion>
  );
}

export default function Dashboard() {
  const { user, loading } = useAuth();
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const { proximasCitas, historialCitas, loadingCitas, errorCitas, cancelar } = useMisCitas(user);

  if (loading) return <Cargando className="py-24">Cargando tus datos…</Cargando>;
  // Con sesión pero sin sus datos (falló /users/me con algo que no es 401).
  if (!user) {
    return (
      <EstadoError className="py-24">
        No se pudieron cargar tus datos. Recarga la página o inténtalo más tarde.
      </EstadoError>
    );
  }

  const cancelarCita = async (cita) => {
    setAviso(null);
    try {
      await cancelar(cita);
      setAviso({ tipo: "hecho", texto: `Has cancelado tu cita ${cuandoEs(cita)}.` });
    } catch (error) {
      console.error("Error al cancelar la cita:", error);
      setAviso({ tipo: "error", texto: error.response?.data?.message || "No se pudo cancelar la cita." });
    }
  };

  const citas = () => {
    if (loadingCitas) return <Cargando className="items-start py-4 text-left">Cargando tus citas…</Cargando>;
    if (errorCitas) return <EstadoError className="items-start py-4 text-left">{errorCitas}</EstadoError>;
    return (
      <MisCitas
        proximasCitas={proximasCitas}
        historialCitas={historialCitas}
        aviso={aviso}
        onCancelar={cancelarCita}
      />
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 md:pt-16">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">Hola, {user.nombre}</h1>
      <Button asChild size="lg" className="mt-6">
        <Link to="/servicios">Reservar cita</Link>
      </Button>

      <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div className="max-w-2xl">{citas()}</div>
        <MisDatos usuaria={user} onEditar={() => setEditando(true)} />
      </div>

      <EditProfileModal isOpen={editando} onOpenChange={setEditando} />
    </div>
  );
}
