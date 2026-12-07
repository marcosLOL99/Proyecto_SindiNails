package com.SindiNails.backend.dto;

import java.util.List;

/**
 * Lo que hace falta para pintar unos días de la agenda del panel: las trabajadoras (las activas y las inactivas
 * que tienen citas esos días), sus turnos y ausencias, los cierres del salón y las citas sin cancelar.
 */
public record AgendaDto(List<TrabajadorAdminDto> trabajadoras, List<TurnoDto> turnos, List<BloqueoDto> ausencias,
                        List<BloqueoDto> cierres, List<CitaDto> citas) {
}
