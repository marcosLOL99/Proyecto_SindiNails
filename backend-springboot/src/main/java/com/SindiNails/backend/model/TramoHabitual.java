package com.SindiNails.backend.model;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.DayOfWeek;
import java.time.LocalTime;

/** Un tramo del horario habitual de una trabajadora: un día de la semana, de una hora a otra. */
@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class TramoHabitual {

    @Enumerated(EnumType.STRING)
    private DayOfWeek dia;
    private LocalTime horaInicio;
    private LocalTime horaFin;
}
