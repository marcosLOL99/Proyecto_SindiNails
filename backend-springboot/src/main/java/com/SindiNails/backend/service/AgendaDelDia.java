package com.SindiNails.backend.service;

import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.PeriodoNoDisponible;
import com.SindiNails.backend.model.Turno;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * La agenda de una trabajadora en un día: decide si un hueco cabe. Es la única comprobación, tanto para los
 * huecos que se ofrecen a las clientas como para las reservas y cambios que se aceptan, así que lo que se
 * ofrece y lo que se acepta no pueden separarse.
 *
 * No consulta la base de datos: recibe ya cargados los turnos de ese día, las citas que ocupan su hueco y las ausencias
 * y bloqueos globales que pueden pisar el hueco (ver {@link CitaService}).
 */
final class AgendaDelDia {

    /** Por qué no cabe un hueco. Se comprueba en este orden y gana el primero. */
    enum Rechazo { EN_EL_PASADO, TRABAJADORA_INACTIVA, FUERA_DE_TURNO, BLOQUEADO, SOLAPA_CON_UNA_CITA }

    private static final int MINUTOS_ENTRE_HUECOS = 15;

    private final LocalDate fecha;
    private final boolean trabajadoraActiva;
    private final List<Turno> turnos;
    private final List<Cita> citas;
    private final List<PeriodoNoDisponible> bloqueos;
    private final LocalDateTime ahora;

    /**
     * @param turnos   los turnos de la trabajadora ese día, ordenados por hora
     * @param citas    sus citas que ocupan su hueco (ni canceladas ni «No vino») y pueden solaparse (sin la cita que se está moviendo)
     * @param bloqueos sus ausencias y los bloqueos globales que pueden pisar el hueco
     */
    AgendaDelDia(LocalDate fecha, boolean trabajadoraActiva, List<Turno> turnos, List<Cita> citas,
                 List<PeriodoNoDisponible> bloqueos, LocalDateTime ahora) {
        this.fecha = fecha;
        this.trabajadoraActiva = trabajadoraActiva;
        this.turnos = turnos;
        this.citas = citas;
        this.bloqueos = bloqueos;
        this.ahora = ahora;
    }

    /** Vacío si el hueco cabe; si no, el primer motivo por el que no cabe. */
    Optional<Rechazo> rechazo(LocalDateTime inicio, LocalDateTime fin) {
        if (inicio.isBefore(ahora)) {
            return Optional.of(Rechazo.EN_EL_PASADO);
        }
        if (!trabajadoraActiva) {
            return Optional.of(Rechazo.TRABAJADORA_INACTIVA);
        }
        if (!dentroDeUnTurno(inicio, fin)) {
            return Optional.of(Rechazo.FUERA_DE_TURNO);
        }
        if (bloqueos.stream().anyMatch(b -> seSolapan(inicio, fin, b.getFechaHoraInicio(), b.getFechaHoraFin()))) {
            return Optional.of(Rechazo.BLOQUEADO);
        }
        if (solapaConUnaCita(inicio, fin)) {
            return Optional.of(Rechazo.SOLAPA_CON_UNA_CITA);
        }
        return Optional.empty();
    }

    boolean solapaConUnaCita(LocalDateTime inicio, LocalDateTime fin) {
        return citas.stream().anyMatch(c -> seSolapan(inicio, fin, c.getFechaHoraInicio(), c.getFechaHoraFin()));
    }

    /** Horas de inicio libres para un servicio de esa duración: cada 15 minutos dentro de los turnos, en orden. */
    List<LocalTime> huecos(int duracionEnMinutos) {
        List<LocalTime> huecos = new ArrayList<>();
        for (Turno turno : turnos) {
            // Con fecha y hora completas: con LocalTime, pasar de las 23:59 daría la vuelta a las 00:00.
            LocalDateTime inicio = fecha.atTime(turno.getHoraInicio());
            LocalDateTime finDelTurno = fecha.atTime(turno.getHoraFin());
            while (!inicio.plusMinutes(duracionEnMinutos).isAfter(finDelTurno)) {
                if (rechazo(inicio, inicio.plusMinutes(duracionEnMinutos)).isEmpty()) {
                    huecos.add(inicio.toLocalTime());
                }
                inicio = inicio.plusMinutes(MINUTOS_ENTRE_HUECOS);
            }
        }
        return huecos;
    }

    private boolean dentroDeUnTurno(LocalDateTime inicio, LocalDateTime fin) {
        return inicio.toLocalDate().equals(fecha) && fin.toLocalDate().equals(fecha)
                && turnos.stream().anyMatch(t -> !inicio.toLocalTime().isBefore(t.getHoraInicio())
                        && !fin.toLocalTime().isAfter(t.getHoraFin()));
    }

    private static boolean seSolapan(LocalDateTime inicio, LocalDateTime fin,
                                     LocalDateTime otroInicio, LocalDateTime otroFin) {
        return inicio.isBefore(otroFin) && fin.isAfter(otroInicio);
    }
}
