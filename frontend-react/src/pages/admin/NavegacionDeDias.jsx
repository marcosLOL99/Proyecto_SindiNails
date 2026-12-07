import { addDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const aDia = (fecha) => format(fecha, "yyyy-MM-dd");
const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const etiquetasDelCalendario = {
  labelPrevious: () => "Mes anterior",
  labelNext: () => "Mes siguiente",
  labelNav: () => "Cambiar de mes",
  labelDayButton: (dia, modificadores) =>
    `${modificadores.today ? "Hoy, " : ""}${format(dia, "PPPP", { locale: es })}`,
};
const formatosDelCalendario = {
  formatCaption: (mes) => conMayuscula(format(mes, "LLLL 'de' yyyy", { locale: es })),
};

// ‹ Hoy › y el día (o la semana) que se ve, que al pulsarlo abre un calendario. Los días van como "yyyy-MM-dd".
// La usan la agenda y la caja del panel.
export default function NavegacionDeDias({ dia, titulo, semana = false, onCambiarDia }) {
  const mover = (pasos) => onCambiarDia(aDia(addDays(parseISO(dia), pasos * (semana ? 7 : 1))));

  return (
    <nav aria-label="Días" className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="icon" aria-label={semana ? "Semana anterior" : "Día anterior"} onClick={() => mover(-1)}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button variant="outline" onClick={() => onCambiarDia(aDia(new Date()))}>
        Hoy
      </Button>
      <Button variant="outline" size="icon" aria-label={semana ? "Semana siguiente" : "Día siguiente"} onClick={() => mover(1)}>
        <ChevronRight aria-hidden="true" />
      </Button>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="text-lg font-semibold">
            {titulo}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2" align="start">
          <Calendar
            mode="single"
            locale={es}
            labels={etiquetasDelCalendario}
            formatters={formatosDelCalendario}
            selected={parseISO(dia)}
            defaultMonth={parseISO(dia)}
            onSelect={(d) => d && onCambiarDia(aDia(d))}
          />
        </PopoverContent>
      </Popover>
    </nav>
  );
}
