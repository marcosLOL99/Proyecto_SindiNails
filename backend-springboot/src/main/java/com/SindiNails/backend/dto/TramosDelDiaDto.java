package com.SindiNails.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/** Los tramos de un día cambiado a mano (vacío: ese día no trabaja). */
public record TramosDelDiaDto(@NotNull(message = "Faltan los tramos.") List<@Valid TramoDto> tramos) {
}
