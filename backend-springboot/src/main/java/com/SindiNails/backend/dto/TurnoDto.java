package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.Turno;
import lombok.Data;
import java.time.LocalTime;
import java.time.LocalDate;


@Data
public class TurnoDto {
    private Long id;
    private Long trabajadorId;
    private String trabajadorNombre;
    private LocalDate fecha;
    private LocalTime horaInicio;
    private LocalTime horaFin;

    public static TurnoDto de(Turno turno) {
        TurnoDto dto = new TurnoDto();
        dto.setId(turno.getId());
        dto.setFecha(turno.getFecha());
        dto.setHoraInicio(turno.getHoraInicio());
        dto.setHoraFin(turno.getHoraFin());
        if (turno.getTrabajador() != null) {
            dto.setTrabajadorId(turno.getTrabajador().getId());
            dto.setTrabajadorNombre(turno.getTrabajador().getNombre());
        }
        return dto;
    }
}
