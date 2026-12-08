import { useFieldArray, useWatch } from "react-hook-form";
import { Plus, X } from "lucide-react";

import { Campo } from "@/components/formulario/Campo";
import { Button } from "@/components/ui/button";
import { tramoSiguiente } from "@/lib/horarios";

const errorEn = (errores, ruta) => ruta.split(".").reduce((o, clave) => o?.[clave], errores)?.message;

// Los tramos de un día ("Desde"–"Hasta") en un formulario de react-hook-form, en el campo `nombre`. `dia` completa
// los nombres de los campos y los botones ("Desde (lunes, tramo 1)", "Quitar tramo 1 del lunes").
export default function TramosDelDia({ control, register, errors, nombre, dia, sinTramos }) {
  const { fields, append, remove } = useFieldArray({ control, name: nombre });
  const valores = useWatch({ control, name: nombre }) ?? [];
  const idBase = `tramo-${nombre.replaceAll(".", "-")}`;

  return (
    <div className="grid gap-2">
      {fields.length === 0 && <p className="text-sm text-muted-foreground">{sinTramos}</p>}
      {fields.map((campo, j) => (
        <div key={campo.id} className="flex items-start gap-2">
          <Campo
            id={`${idBase}-${j}-inicio`}
            type="time"
            className="flex-1"
            etiqueta={
              <>
                Desde<span className="sr-only"> ({dia}, tramo {j + 1})</span>
              </>
            }
            error={errorEn(errors, `${nombre}.${j}.inicio`)}
            {...register(`${nombre}.${j}.inicio`)}
          />
          <Campo
            id={`${idBase}-${j}-fin`}
            type="time"
            className="flex-1"
            etiqueta={
              <>
                Hasta<span className="sr-only"> ({dia}, tramo {j + 1})</span>
              </>
            }
            error={errorEn(errors, `${nombre}.${j}.fin`)}
            {...register(`${nombre}.${j}.fin`)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-7 shrink-0"
            aria-label={`Quitar tramo ${j + 1} del ${dia}`}
            onClick={() => remove(j)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="justify-self-start"
        aria-label={`Añadir tramo al ${dia}`}
        onClick={() => append(tramoSiguiente(valores))}
      >
        <Plus aria-hidden="true" />
        Añadir tramo
      </Button>
    </div>
  );
}
