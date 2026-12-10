import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { UserPlus } from "lucide-react";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { coincideConLaBusqueda } from "@/lib/clientas";
import { formatearPrecio } from "@/lib/formato";
import { actualizarCita, crearCita } from "@/services/citas";
import { crearClienta } from "@/services/clientas";

import { horaDe, nombreCompleto } from "./textos";
import { useOpcionesDeLaCita } from "./useOpcionesDeLaCita";

const esquema = z
  .object({
    modo: z.enum(["buscar", "nueva"]),
    idCliente: z.string(),
    nombre: z.string().trim(),
    telefono: z.string().trim(),
    idServicio: z.string().min(1, "Elige un servicio."),
    idTrabajador: z.string().min(1, "Elige una trabajadora."),
    dia: z.string().min(1, "Elige un día."),
    hora: z.string().min(1, "Elige una hora."),
  })
  .superRefine((v, ctx) => {
    if (v.modo === "buscar" && !v.idCliente) {
      ctx.addIssue({ code: "custom", path: ["idCliente"], message: "Elige una clienta o da de alta una nueva." });
    }
    if (v.modo === "nueva" && !v.nombre) {
      ctx.addIssue({ code: "custom", path: ["nombre"], message: "El nombre es obligatorio." });
    }
    if (v.modo === "nueva" && !v.telefono) {
      ctx.addIssue({ code: "custom", path: ["telefono"], message: "El teléfono es obligatorio." });
    }
  });

// Sin tildes ni mayúsculas, para buscar "rocio" y encontrar a Rocío.
const MAXIMO_DE_RESULTADOS = 6;

// Radix Select avisa con "" al montarse con un valor (vaciaría la hora preelegida): solo cuenta una elección real.
const soloEleccionReal = (onChange) => (valor) => valor && onChange(valor);

function ErrorDe({ id, children }) {
  return children ? (
    <p id={id} className="text-sm font-semibold text-destructive">
      {children}
    </p>
  ) : null;
}

// Crear una cita (desde un hueco o el botón "Nueva cita") o mover una que ya existe.
// Al crear se elige la clienta buscándola por nombre o teléfono, o se da de alta una nueva sin cuenta.
// Solo se ofrecen las horas que de verdad caben (las mismas reglas que la reserva de las clientas).
export default function FormularioDeCita({ cita, inicial, trabajadoras, onCerrar, onHecho }) {
  const moviendo = Boolean(cita);
  const form = useForm({
    resolver: zodResolver(esquema),
    defaultValues: {
      modo: "buscar",
      idCliente: String(cita ? cita.cliente.id : (inicial.clientaId ?? "")),
      nombre: "",
      telefono: "",
      idServicio: cita ? String(cita.servicio.id) : "",
      idTrabajador: String(cita ? cita.trabajador.id : (inicial.trabajadoraId ?? "")),
      dia: cita ? cita.fechaHoraInicio.slice(0, 10) : inicial.dia,
      hora: "",
    },
  });
  const { register, control, watch, setValue, handleSubmit, formState } = form;
  const [modo, idCliente, idServicio, idTrabajador, dia, hora] = watch([
    "modo",
    "idCliente",
    "idServicio",
    "idTrabajador",
    "dia",
    "hora",
  ]);
  const { clientas, setClientas, servicios, errorAlCargar, horas, cargandoHoras, errorEnHoras, reintentarHoras } =
    useOpcionesDeLaCita({
    conClientas: !moviendo,
    citaQueSeMueve: cita?.id,
    idServicio,
    idTrabajador,
    dia,
  });
  // Con un servicio elegido, primero quien lo hace; las demás, al final y marcadas (el salón puede darles la cita).
  const haceElServicio = (t) => !idServicio || t.servicios.includes(Number(idServicio));
  const trabajadorasPorServicio = [...trabajadoras.filter(haceElServicio), ...trabajadoras.filter((t) => !haceElServicio(t))];
  const [busqueda, setBusqueda] = useState("");
  const [errorAlGuardar, setErrorAlGuardar] = useState(null);

  // La hora del hueco pulsado (o la de la cita que se mueve) se elige sola si sigue libre.
  const horaPreferida = useRef(cita ? horaDe(cita.fechaHoraInicio) : inicial.hora);
  useEffect(() => {
    if (cargandoHoras) {
      // Mientras llegan las horas nuevas no queda ninguna elegida (la de antes puede no estar libre); se recuerda.
      horaPreferida.current = form.getValues("hora") || horaPreferida.current;
      setValue("hora", "");
      return;
    }
    const actual = form.getValues("hora") || horaPreferida.current;
    setValue("hora", horas.includes(actual) ? actual : "");
  }, [horas, cargandoHoras, form, setValue]);

  const elegida = moviendo ? cita.cliente : clientas.find((c) => String(c.id) === idCliente);
  const resultados = useMemo(() => {
    if (!busqueda.trim()) {
      return [];
    }
    return clientas.filter((c) => coincideConLaBusqueda(c, busqueda)).slice(0, MAXIMO_DE_RESULTADOS);
  }, [busqueda, clientas]);

  const porTipo = useMemo(() => {
    const grupos = new Map();
    for (const s of servicios) {
      const tipo = s.tipoServicio?.nombre ?? "Otros";
      grupos.set(tipo, [...(grupos.get(tipo) ?? []), s]);
    }
    return [...grupos];
  }, [servicios]);

  const darDeAlta = () => {
    const texto = busqueda.trim();
    const esTelefono = /^[\d\s+]+$/.test(texto);
    setValue("nombre", esTelefono ? "" : texto);
    setValue("telefono", esTelefono ? texto : "");
    setValue("modo", "nueva");
  };

  const guardar = async (v) => {
    setErrorAlGuardar(null);
    const datos = {
      idServicio: Number(v.idServicio),
      idTrabajador: Number(v.idTrabajador),
      fechaHoraInicio: `${v.dia}T${v.hora}:00`,
    };
    try {
      if (moviendo) {
        await actualizarCita(cita.id, datos);
        onHecho("Cita movida.");
        return;
      }
      let id = v.idCliente;
      if (v.modo === "nueva") {
        const nueva = await crearClienta({ nombre: v.nombre, telefono: v.telefono });
        // Ya existe: si la cita falla y se vuelve a intentar, no se da de alta otra vez.
        setClientas((lista) => [...lista, nueva]);
        setValue("idCliente", String(nueva.id));
        setValue("modo", "buscar");
        id = nueva.id;
      }
      await crearCita({ idCliente: Number(id), ...datos });
      onHecho("Cita reservada.");
    } catch (e) {
      setErrorAlGuardar(e.response?.data?.message || "No se pudo guardar la cita.");
    }
  };

  const verbo = moviendo ? "Mover" : "Reservar";
  const enviando = formState.isSubmitting;
  const errores = formState.errors;

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{moviendo ? "Mover cita" : "Nueva cita"}</DialogTitle>
          <DialogDescription>
            {moviendo
              ? "Elige el nuevo día, la hora o la trabajadora."
              : "Busca a la clienta o dala de alta, y elige el servicio y la hora."}
          </DialogDescription>
        </DialogHeader>

        {errorAlCargar && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            No se pudieron cargar las clientas o los servicios. Cierra y vuelve a intentarlo.
          </p>
        )}

        <form noValidate onSubmit={handleSubmit(guardar)} className="grid gap-5">
          {elegida ? (
            <div className="grid gap-1">
              <p className="text-sm font-semibold">Clienta</p>
              <div className="flex items-center justify-between gap-3 rounded-lg bg-secondary px-3 py-2">
                <div>
                  <p className="font-semibold">{nombreCompleto(elegida)}</p>
                  {elegida.telefono && <p className="text-sm text-muted-foreground">{elegida.telefono}</p>}
                </div>
                {!moviendo && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setValue("idCliente", "")}>
                    Cambiar
                  </Button>
                )}
              </div>
            </div>
          ) : modo === "nueva" ? (
            <fieldset className="grid gap-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-semibold">Clienta nueva, sin cuenta</legend>
              <Campo
                id="nueva-nombre"
                etiqueta="Nombre"
                autoComplete="off"
                error={errores.nombre?.message}
                {...register("nombre")}
              />
              <Campo
                id="nueva-telefono"
                etiqueta="Teléfono"
                type="tel"
                autoComplete="off"
                error={errores.telefono?.message}
                {...register("telefono")}
              />
              <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => setValue("modo", "buscar")}>
                Buscar otra clienta
              </Button>
            </fieldset>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="buscar-clienta">Clienta</Label>
              <Input
                id="buscar-clienta"
                type="search"
                autoComplete="off"
                placeholder="Nombre o teléfono"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                aria-invalid={errores.idCliente ? true : undefined}
                aria-describedby={errores.idCliente ? "clienta-error" : undefined}
              />
              <ErrorDe id="clienta-error">{errores.idCliente?.message}</ErrorDe>
              {busqueda.trim() && (
                <ul className="grid gap-1">
                  {resultados.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setValue("idCliente", String(c.id), { shouldValidate: formState.isSubmitted });
                          setBusqueda("");
                        }}
                        className="flex w-full items-baseline justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="font-semibold">{nombreCompleto(c)}</span>
                        <span className="text-sm text-muted-foreground">{c.telefono}</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={darDeAlta}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-semibold text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <UserPlus aria-hidden="true" className="size-4" />
                      Nueva clienta: {busqueda.trim()}
                    </button>
                  </li>
                </ul>
              )}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="servicio">Servicio</Label>
            <Controller
              name="idServicio"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={soloEleccionReal(field.onChange)}>
                  <SelectTrigger
                    id="servicio"
                    aria-invalid={errores.idServicio ? true : undefined}
                    aria-describedby={errores.idServicio ? "servicio-error" : undefined}
                  >
                    <SelectValue placeholder="Elige un servicio" />
                  </SelectTrigger>
                  <SelectContent>
                    {porTipo.map(([tipo, lista]) => (
                      <SelectGroup key={tipo}>
                        <SelectLabel>{tipo}</SelectLabel>
                        {lista.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.nombre}
                            {s.oculto && " (oculto)"}, {s.duracionEnMinutos} min, {formatearPrecio(s.precio)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <ErrorDe id="servicio-error">{errores.idServicio?.message}</ErrorDe>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="trabajadora">Trabajadora</Label>
              <Controller
                name="idTrabajador"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={soloEleccionReal(field.onChange)}>
                    <SelectTrigger id="trabajadora">
                      <SelectValue placeholder="Elige una trabajadora" />
                    </SelectTrigger>
                    <SelectContent>
                      {trabajadorasPorServicio.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {nombreCompleto(t)}
                          {!haceElServicio(t) && " (no lo hace)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <ErrorDe id="trabajadora-error">{errores.idTrabajador?.message}</ErrorDe>
            </div>
            <Campo id="dia" etiqueta="Día" type="date" error={errores.dia?.message} {...register("dia")} />
          </div>

          {idServicio && idTrabajador && dia && (
            <div className="grid gap-2">
              {cargandoHoras ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Buscando las horas libres…
                </p>
              ) : errorEnHoras ? (
                <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
                  <span>No se pudieron cargar las horas libres.</span>
                  <Button type="button" variant="outline" size="sm" onClick={reintentarHoras}>
                    Reintentar
                  </Button>
                </div>
              ) : horas.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay horas libres ese día para este servicio.</p>
              ) : (
                <>
                  <Label htmlFor="hora">Hora</Label>
                  <Controller
                    name="hora"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={soloEleccionReal(field.onChange)}>
                        <SelectTrigger
                          id="hora"
                          aria-invalid={errores.hora ? true : undefined}
                          aria-describedby={errores.hora ? "hora-error" : undefined}
                        >
                          <SelectValue placeholder="Elige una hora" />
                        </SelectTrigger>
                        <SelectContent>
                          {horas.map((h) => (
                            <SelectItem key={h} value={h}>
                              {h}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <ErrorDe id="hora-error">{errores.hora?.message}</ErrorDe>
                </>
              )}
            </div>
          )}

          {errorAlGuardar && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errorAlGuardar}
            </p>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={onCerrar}>
              Cerrar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? (moviendo ? "Moviendo…" : "Reservando…") : hora ? `${verbo} a las ${hora}` : verbo}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
