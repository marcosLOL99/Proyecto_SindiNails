package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.TramoHabitual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.Comparator;
import java.util.List;

/** El horario habitual de una trabajadora: sus tramos, por día de la semana y hora. */
public record HorarioDto(@NotNull(message = "Faltan los tramos.") List<@Valid TramoHabitualDto> tramos) {

    public static HorarioDto de(List<TramoHabitual> tramos) {
        return new HorarioDto(tramos.stream()
                .sorted(Comparator.comparing(TramoHabitual::getDia).thenComparing(TramoHabitual::getHoraInicio))
                .map(TramoHabitualDto::de)
                .toList());
    }
}
