import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, EyeOff, FolderPlus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Cargando, EstadoError, EstadoVacio } from "@/components/estados/Estados";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatearPrecio } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { borrarCategoria } from "@/services/servicios";

import FormularioDeCategoria from "./FormularioDeCategoria";
import FormularioDeServicio from "./FormularioDeServicio";
import { useCatalogoDelPanel } from "./useCatalogoDelPanel";

// Las flechas para mover algo un puesto. Cada una tiene su id: tras moverlo, el foco vuelve a la misma flecha.
function Flechas({ nombre, clave, indice, total, onMover }) {
  const flecha = (paso, Icono, texto) => (
    <Button
      id={`${paso < 0 ? "subir" : "bajar"}-${clave}`}
      variant="outline"
      size="icon"
      className="size-11"
      aria-label={`${texto} ${nombre}`}
      disabled={paso < 0 ? indice === 0 : indice === total - 1}
      onClick={() => onMover(paso)}
    >
      <Icono aria-hidden="true" />
    </Button>
  );
  return (
    <div className="flex shrink-0 gap-2">
      {flecha(-1, ArrowUp, "Subir")}
      {flecha(1, ArrowDown, "Bajar")}
    </div>
  );
}

// Nombre, duración y precio de un servicio; si está oculto a las clientas, atenuado y con la etiqueta.
function DatosDelServicio({ servicio }) {
  return (
    <>
      <span className="min-w-0 break-words font-semibold">{servicio.nombre}</span>
      {servicio.oculto && (
        <span className="inline-flex items-center gap-1 justify-self-start rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          <EyeOff aria-hidden="true" className="size-3.5" />
          Oculto
        </span>
      )}
      <span className="tabular-nums text-muted-foreground sm:col-start-3">{servicio.duracionEnMinutos} min</span>
      <span className="tabular-nums sm:text-right">{formatearPrecio(servicio.precio)}</span>
    </>
  );
}

const FILA = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_5rem_6rem]";

// El catálogo del salón: una sección por categoría, en el orden en que salen en la web, con sus servicios.
// Cada servicio se pulsa para editarlo (y ocultarlo o borrarlo); con «Ordenar», flechas para cambiar el orden.
export default function AdminServicios() {
  const { secciones, categorias, error, recargar, moverCategoria, moverServicio } = useCatalogoDelPanel();
  const [ordenando, setOrdenando] = useState(false);
  // null, { categoria? } (formulario de categoría) o { servicio?, categoriaId? } (formulario de servicio).
  const [editandoCategoria, setEditandoCategoria] = useState(null);
  const [editandoServicio, setEditandoServicio] = useState(null);
  const [borrandoCategoria, setBorrandoCategoria] = useState(null);
  const [anuncio, setAnuncio] = useState("");
  // La flecha que acaba de pulsarse: el foco vuelve a ella (o a la otra, si ya no se puede mover más).
  const [foco, setFoco] = useState(null);

  useEffect(() => {
    if (!foco) return;
    const pulsada = document.getElementById(foco.id);
    (pulsada && !pulsada.disabled ? pulsada : document.getElementById(foco.otra))?.focus();
  }, [foco, secciones]);

  const hecho = (mensaje) => {
    toast.success(mensaje);
    setEditandoCategoria(null);
    setEditandoServicio(null);
    recargar();
  };

  const mover = (guardar, { clave, nombre, indice, total }, paso) => {
    const puesto = indice + paso;
    setFoco({ id: `${paso < 0 ? "subir" : "bajar"}-${clave}`, otra: `${paso < 0 ? "bajar" : "subir"}-${clave}` });
    setAnuncio(`${nombre}, puesto ${puesto + 1} de ${total}.`);
    guardar(paso).catch((e) => {
      toast.error(e.response?.data?.message || "No se pudo guardar el orden.");
      recargar();
    });
  };

  const borrar = async () => {
    try {
      await borrarCategoria(borrandoCategoria.id);
      hecho("Categoría borrada.");
    } catch (e) {
      toast.error(e.response?.data?.message || "No se pudo borrar la categoría.");
    } finally {
      setBorrandoCategoria(null);
    }
  };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl">Servicios</h1>
        <div className="flex flex-wrap gap-2">
          {secciones?.length > 0 && (
            <Button
              variant={ordenando ? "default" : "outline"}
              onClick={() => {
                setOrdenando((o) => !o);
                setFoco(null);
              }}
            >
              {ordenando ? "Hecho" : "Ordenar"}
            </Button>
          )}
          {!ordenando && (
            <Button onClick={() => setEditandoCategoria({})}>
              <FolderPlus aria-hidden="true" />
              Nueva categoría
            </Button>
          )}
        </div>
      </header>

      <p role="status" className="sr-only">
        {anuncio}
      </p>

      {error ? (
        <EstadoError onReintentar={recargar}>No se pudo cargar el catálogo.</EstadoError>
      ) : !secciones ? (
        <Cargando>Cargando el catálogo…</Cargando>
      ) : secciones.length === 0 ? (
        <EstadoVacio titulo="Aún no hay categorías">
          Los servicios se agrupan en categorías (Manicura, Pedicura…). Crea la primera con «Nueva categoría».
        </EstadoVacio>
      ) : (
        <>
          <p className="max-w-prose text-muted-foreground">
            {ordenando
              ? "Mueve las categorías y los servicios con las flechas: cada cambio se guarda al momento."
              : "En este orden salen en la web y al reservar. Los ocultos solo se ven aquí y en la agenda."}
          </p>
          <div className="grid max-w-4xl gap-8">
            {secciones.map(({ categoria, servicios }, i) => (
              <section key={categoria.id} aria-labelledby={`categoria-${categoria.id}`} className="grid gap-2 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-baseline gap-3">
                    <h2 id={`categoria-${categoria.id}`} className="min-w-0 break-words font-display text-2xl">
                      {categoria.nombre}
                    </h2>
                    <span className="text-sm text-muted-foreground">
                      {servicios.length} {servicios.length === 1 ? "servicio" : "servicios"}
                    </span>
                  </div>
                  {ordenando ? (
                    <Flechas
                      nombre={categoria.nombre}
                      clave={`categoria-${categoria.id}`}
                      indice={i}
                      total={secciones.length}
                      onMover={(paso) =>
                        mover(
                          (p) => moverCategoria(categoria.id, p),
                          { clave: `categoria-${categoria.id}`, nombre: categoria.nombre, indice: i, total: secciones.length },
                          paso,
                        )
                      }
                    />
                  ) : (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Renombrar ${categoria.nombre}`}
                        onClick={() => setEditandoCategoria({ categoria })}
                      >
                        Renombrar
                      </Button>
                      {servicios.length === 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          aria-label={`Borrar ${categoria.nombre}`}
                          onClick={() => setBorrandoCategoria(categoria)}
                        >
                          Borrar
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {servicios.length === 0 ? (
                  <p className="py-2 text-muted-foreground">Aún no tiene servicios.</p>
                ) : (
                  <ul aria-label={`Servicios de ${categoria.nombre}`} className="divide-y">
                    {servicios.map((servicio, j) => (
                      <li key={servicio.id} className={cn(servicio.oculto && "text-muted-foreground")}>
                        {ordenando ? (
                          <div className="flex items-center justify-between gap-4 px-2 py-2">
                            <span className="min-w-0 break-words font-semibold">{servicio.nombre}</span>
                            <Flechas
                              nombre={servicio.nombre}
                              clave={`servicio-${servicio.id}`}
                              indice={j}
                              total={servicios.length}
                              onMover={(paso) =>
                                mover(
                                  (p) => moverServicio(servicio, p),
                                  { clave: `servicio-${servicio.id}`, nombre: servicio.nombre, indice: j, total: servicios.length },
                                  paso,
                                )
                              }
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditandoServicio({ servicio })}
                            className={cn(
                              FILA,
                              "w-full rounded-md text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            )}
                          >
                            <DatosDelServicio servicio={servicio} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {!ordenando && (
                  <Button
                    variant="link"
                    className="justify-self-start px-2"
                    aria-label={`Añadir servicio a ${categoria.nombre}`}
                    onClick={() => setEditandoServicio({ categoriaId: categoria.id })}
                  >
                    <Plus aria-hidden="true" />
                    Añadir servicio
                  </Button>
                )}
              </section>
            ))}
          </div>
        </>
      )}

      {editandoCategoria && (
        <FormularioDeCategoria
          categoria={editandoCategoria.categoria}
          onGuardada={hecho}
          onCerrar={() => setEditandoCategoria(null)}
        />
      )}
      {editandoServicio && (
        <FormularioDeServicio
          servicio={editandoServicio.servicio}
          categoriaId={editandoServicio.categoriaId}
          categorias={categorias}
          onGuardado={hecho}
          onCerrar={() => setEditandoServicio(null)}
        />
      )}
      <AlertDialog open={Boolean(borrandoCategoria)} onOpenChange={(abierto) => !abierto && setBorrandoCategoria(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar la categoría «{borrandoCategoria?.nombre}»?</AlertDialogTitle>
            <AlertDialogDescription>No tiene servicios. Se borra para siempre.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={borrar} className={buttonVariants({ variant: "destructive" })}>
              Sí, borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
