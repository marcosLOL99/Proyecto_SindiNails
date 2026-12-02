import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Estados comunes de las páginas: cargando, vacío y error (dirección "Trazo", ver DISENO.md).

// El círculo del logo dibujándose con un trazo fino. Con "reducir movimiento" la animación
// queda en su último fotograma: el círculo entero y quieto (regla global de index.css).
function CirculoDeTrazo({ className }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("size-10 -rotate-90", className)}>
      <circle cx="24" cy="24" r="20" fill="none" className="stroke-border" strokeWidth="1.5" />
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        pathLength="100"
        strokeDasharray="100"
        strokeLinecap="round"
        strokeWidth="1.5"
        className="animate-trazo stroke-trazo"
      />
    </svg>
  );
}

export function Cargando({ children, className }) {
  return (
    <div role="status" className={cn("flex flex-col items-center gap-3 py-12 text-center", className)}>
      <CirculoDeTrazo />
      <p className="text-muted-foreground">{children}</p>
    </div>
  );
}

export function EstadoVacio({ titulo, children, accion, className }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 py-12 text-center", className)}>
      <span aria-hidden="true" className="text-2xl leading-none text-destello">
        ✦
      </span>
      <p className="text-lg font-semibold">{titulo}</p>
      {children && <p className="max-w-prose text-muted-foreground">{children}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function EstadoError({ children, onReintentar, className }) {
  return (
    <div className={cn("flex flex-col items-center gap-4 py-12 text-center", className)}>
      <p role="alert" className="max-w-prose font-semibold text-destructive">
        {children}
      </p>
      {onReintentar && (
        <Button variant="outline" onClick={onReintentar}>
          Reintentar
        </Button>
      )}
    </div>
  );
}
