import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarPlus, ChevronLeft, Phone } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Cargando, EstadoError } from "@/components/estados/Estados";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAXIMO_DE_NOTAS } from "@/lib/clientas";
import { formatearImporte } from "@/lib/formato";
import { actualizarClienta } from "@/services/clientas";

import { comoSePago, conMayuscula, estadoDe, nombreCompleto } from "../agenda/textos";
import FormularioDeClienta from "./FormularioDeClienta";
import { useFicha } from "./useFicha";

// "4 ene 2030": corta, para que quepa en el resumen.
const fechaCorta = (fechaHora) => format(parseISO(fechaHora), "d MMM yyyy", { locale: es });
const cuandoEs = (fechaHora) =>
  conMayuscula(format(parseISO(fechaHora), "EEEE, d 'de' MMMM 'de' yyyy, HH:mm", { locale: es }));

// Los datos que se envían al editar: el backend sustituye todos los campos.
const datosDe = (clienta) => ({
  nombre: clienta.nombre,
  apellidos: clienta.apellidos ?? "",
  telefono: clienta.telefono ?? "",
  email: clienta.email ?? "",
  notas: clienta.notas ?? "",
});

const esProxima = (cita, ahora) =>
  ["PENDIENTE", "CONFIRMADA"].includes(cita.estado) && parseISO(cita.fechaHoraInicio) > ahora;

// La ficha de una clienta (/admin/clientes/:id): contacto, resumen, notas internas y sus citas.
export default function FichaDeClienta() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { ficha, error, recargar } = useFicha(id);
  const [editando, setEditando] = useState(false);

  if (error === "no-existe") {
    return (
      <div className="grid justify-items-center gap-4 py-12 text-center">
        <p role="alert" className="font-semibold">
          Esta clienta no existe.
        </p>
        <Link to="/admin/clientes" className="font-semibold text-primary underline-offset-4 hover:underline">
          Ver todas las clientas
        </Link>
      </div>
    );
  }
  if (error) {
    return <EstadoError onReintentar={recargar}>No se pudo cargar la ficha.</EstadoError>;
  }
  if (!ficha) {
    return <Cargando>Cargando la ficha…</Cargando>;
  }

  const { clienta } = ficha;
  const ahora = new Date();
  const proximas = ficha.citas.filter((cita) => esProxima(cita, ahora)).reverse();
  const historial = ficha.citas.filter((cita) => !esProxima(cita, ahora));

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <Link
          to="/admin/clientes"
          className="inline-flex items-center gap-1 justify-self-start text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Todas las clientas
        </Link>
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-2">
            <h1 className="font-display text-4xl">{nombreCompleto(clienta)}</h1>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              {clienta.telefono && (
                <a
                  href={`tel:${clienta.telefono}`}
                  className="inline-flex items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Phone aria-hidden="true" className="size-4" />
                  Llamar al {clienta.telefono}
                </a>
              )}
              {clienta.email && <span className="text-muted-foreground">{clienta.email}</span>}
              <span className="text-muted-foreground">
                {clienta.tieneCuenta ? "Con cuenta en la web" : "Sin cuenta en la web"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditando(true)}>
              Editar datos
            </Button>
            <Button onClick={() => navigate("/admin/agenda", { state: { nuevaCitaPara: clienta.id } })}>
              <CalendarPlus aria-hidden="true" />
              Nueva cita
            </Button>
          </div>
        </header>
      </div>

      <ul aria-label="Resumen" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-5">
        <Dato nombre="Ha gastado" valor={formatearImporte(ficha.gastado)} />
        <Dato nombre="Visitas" valor={ficha.visitas} />
        <Dato nombre="Última visita" valor={clienta.ultimaVisita ? fechaCorta(clienta.ultimaVisita) : "Aún no ha venido"} />
        <Dato nombre="No vino" valor={ficha.noVino} />
        <Dato nombre="Canceladas" valor={ficha.canceladas} />
      </ul>

      <Notas key={clienta.notas ?? ""} clienta={clienta} onGuardadas={recargar} />

      {ficha.citas.length === 0 ? (
        <p className="text-muted-foreground">Aún no tiene citas.</p>
      ) : (
        <div className="grid max-w-3xl gap-8">
          {proximas.length > 0 && <ListaDeCitas id="proximas" titulo="Próximas citas" citas={proximas} ahora={ahora} />}
          {historial.length > 0 && <ListaDeCitas id="historial" titulo="Historial" citas={historial} ahora={ahora} />}
        </div>
      )}

      {editando && (
        <FormularioDeClienta
          clienta={clienta}
          onGuardada={() => {
            setEditando(false);
            toast.success("Datos guardados.");
            recargar();
          }}
          onBorrada={() => {
            toast.success("Clienta borrada.");
            navigate("/admin/clientes");
          }}
          onCerrar={() => setEditando(false)}
        />
      )}
    </div>
  );
}

function Dato({ nombre, valor }) {
  return (
    <li className="grid content-start gap-1 bg-card px-4 py-3 last:col-span-2 sm:last:col-span-1">
      <span className="text-sm text-muted-foreground">{nombre}</span>
      <span className="text-lg font-semibold tabular-nums">{valor}</span>
    </li>
  );
}

const esquemaDeNotas = z.object({
  notas: z.string().max(MAXIMO_DE_NOTAS, `Las notas no pueden pasar de ${MAXIMO_DE_NOTAS} caracteres.`),
});

// Las notas internas: alergias, preferencias… Solo las ve el salón (nunca salen en la web de la clienta).
function Notas({ clienta, onGuardadas }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(esquemaDeNotas), defaultValues: { notas: clienta.notas ?? "" } });

  const guardar = async ({ notas }) => {
    try {
      await actualizarClienta(clienta.id, { ...datosDe(clienta), notas });
      toast.success("Notas guardadas.");
      onGuardadas();
    } catch (e) {
      setError("root", { message: e.response?.data?.message || "No se pudieron guardar las notas." });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(guardar)} className="grid max-w-3xl gap-2">
      <Label htmlFor="notas-internas" className="text-base font-semibold">
        Notas internas
      </Label>
      <p id="notas-ayuda" className="text-sm text-muted-foreground">
        Solo las ve el salón: alergias, preferencias, lo que conviene recordar.
      </p>
      <Textarea
        id="notas-internas"
        rows={3}
        aria-describedby={errors.notas ? "notas-ayuda notas-error" : "notas-ayuda"}
        aria-invalid={errors.notas ? true : undefined}
        {...register("notas")}
      />
      {errors.notas && (
        <p id="notas-error" className="text-sm font-semibold text-destructive">
          {errors.notas.message}
        </p>
      )}
      {errors.root && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" variant="outline" className="justify-self-start" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? "Guardando…" : "Guardar notas"}
      </Button>
    </form>
  );
}

// Lo que pasó con la cita: "Cobrado 25,50 € con tarjeta", "No vino", "Cancelada"… Una cita pasada que sigue
// pendiente o confirmada está sin cobrar (sale en "Por cobrar" de la caja de su día).
const resultadoDe = (cita, ahora) => {
  if (cita.cobro) {
    return `Cobrado ${formatearImporte(cita.cobro.importe)} ${comoSePago(cita.cobro.metodoPago)}`;
  }
  if (["PENDIENTE", "CONFIRMADA"].includes(cita.estado) && parseISO(cita.fechaHoraInicio) <= ahora) {
    return "Sin cobrar";
  }
  return estadoDe(cita);
};

function ListaDeCitas({ id, titulo, citas, ahora }) {
  return (
    <section aria-labelledby={id} className="grid content-start gap-3">
      <h2 id={id} className="text-xl font-semibold">
        {titulo}
      </h2>
      <ul className="grid divide-y rounded-lg border bg-card">
        {citas.map((cita) => (
          <li key={cita.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-x-4">
            <div className="grid gap-0.5">
              <Link
                to={`/admin/agenda?dia=${cita.fechaHoraInicio.slice(0, 10)}`}
                className="font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {cuandoEs(cita.fechaHoraInicio)}
              </Link>
              <span className="text-sm text-muted-foreground">
                {cita.servicio.nombre}, con {cita.trabajador.nombre}
              </span>
            </div>
            <span
              className={
                cita.estado === "NO_PRESENTADA" || cita.estado === "CANCELADA"
                  ? "text-sm font-semibold text-destructive"
                  : "text-sm"
              }
            >
              {resultadoDe(cita, ahora)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
