package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.ColorDeTrabajadora;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * El informe de un periodo del panel. Lo cobrado cuenta el día del cobro (como la caja); las citas, el día en que
 * empiezan. {@code ocupacion} (de 0 a 1) es nula si nadie tenía turno.
 */
public record InformeDto(BigDecimal cobrado, int cobros, List<Ingreso> ingresos, Citas citas, Double ocupacion,
                         List<Servicio> servicios, List<Trabajadora> trabajadoras, Clientas clientas) {

    /** Lo cobrado en un día, o en un mes (su día 1), con cuántos cobros. */
    public record Ingreso(LocalDate fecha, BigDecimal importe, int cobros) {
    }

    /** Todas las citas del periodo (también las canceladas), y cuántas se cancelaron o no vino la clienta. */
    public record Citas(int total, int canceladas, int noVino) {
    }

    /** Un servicio y cuántas veces se pidió (citas sin cancelar). */
    public record Servicio(Long id, String nombre, int citas) {
    }

    /**
     * Una trabajadora con algo en el periodo: sus citas que ocupan su hueco (ni canceladas ni «No vino»), sus minutos
     * con cita y de turno (sin sus ausencias ni los cierres del salón), su ocupación y lo cobrado de sus citas.
     */
    public record Trabajadora(Long id, String nombre, String apellidos, ColorDeTrabajadora color, int citas,
                              long minutosConCita, long minutosDeTurno, Double ocupacion, BigDecimal cobrado) {
    }

    /** Clientas que vinieron en el periodo: nuevas (su primera visita cae en él) y habituales (ya habían venido). */
    public record Clientas(int nuevas, int habituales) {
    }
}
