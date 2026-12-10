package com.SindiNails.backend.dto;

import java.time.LocalDate;
import java.util.List;

/** Un día de una trabajadora: sus turnos y si se cambió a mano (el horario habitual no lo toca). */
public record DiaDeTrabajoDto(LocalDate fecha, List<TramoDto> tramos, boolean cambiado) {
}
