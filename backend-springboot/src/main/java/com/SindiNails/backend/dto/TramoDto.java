package com.SindiNails.backend.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

/** Un tramo de un día: de una hora a otra. */
public record TramoDto(
        @NotNull(message = "Falta la hora de inicio.") LocalTime horaInicio,
        @NotNull(message = "Falta la hora de fin.") LocalTime horaFin) {
}
