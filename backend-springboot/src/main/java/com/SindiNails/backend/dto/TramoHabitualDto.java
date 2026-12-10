package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.TramoHabitual;
import jakarta.validation.constraints.NotNull;

import java.time.DayOfWeek;
import java.time.LocalTime;

/** Un tramo del horario habitual: un día de la semana, de una hora a otra. */
public record TramoHabitualDto(
        @NotNull(message = "Falta el día.") DayOfWeek dia,
        @NotNull(message = "Falta la hora de inicio.") LocalTime horaInicio,
        @NotNull(message = "Falta la hora de fin.") LocalTime horaFin) {

    public static TramoHabitualDto de(TramoHabitual t) {
        return new TramoHabitualDto(t.getDia(), t.getHoraInicio(), t.getHoraFin());
    }
}
