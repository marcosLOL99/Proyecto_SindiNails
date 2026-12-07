package com.SindiNails.backend.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * La ficha de una clienta en el panel: sus datos (con la última visita), lo que ha gastado (la suma de sus cobros),
 * sus visitas (citas completadas), las veces que no vino, sus citas canceladas y todas sus citas, de la más nueva a
 * la más antigua.
 */
public record FichaDeClientaDto(ClientaAdminDto clienta, BigDecimal gastado, long visitas, long noVino,
                                long canceladas, List<CitaDto> citas) {
}
