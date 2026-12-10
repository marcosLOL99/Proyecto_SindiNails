package com.SindiNails.backend.dto;

import java.util.List;

/**
 * Lo que requiere atención en el resumen del panel: las citas sin cerrar (de los días anteriores, sin cobrar,
 * cancelar ni marcar «No vino») y las trabajadoras que pueden recibir citas pero no tienen horario habitual.
 */
public record AvisosDto(List<CitaDto> sinCerrar, List<TrabajadorAdminDto> sinHorario) {
}
