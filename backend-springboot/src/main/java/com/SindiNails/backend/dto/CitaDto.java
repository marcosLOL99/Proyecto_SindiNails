package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.Cita;
import java.time.LocalDateTime;

import com.SindiNails.backend.model.EstadoCita;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CitaDto {
    private Long id;
    private LocalDateTime fechaHoraInicio;
    private LocalDateTime fechaHoraFin;
    private EstadoCita estado;
    private ServicioResumenDto servicio;
    private TrabajadorDto trabajador;
    private UsuarioResumenDto cliente;
    /** Nulo mientras no se ha cobrado. */
    private CobroDto cobro;

    public static CitaDto de(Cita cita) {
        ServicioResumenDto servicioDto = ServicioResumenDto.builder()
                .id(cita.getServicio().getId())
                .nombre(cita.getServicio().getNombre())
                .precio(cita.getServicio().getPrecio())
                .duracionEnMinutos(cita.getServicio().getDuracionEnMinutos())
                .build();

        TrabajadorDto trabajadorDto = TrabajadorDto.builder()
                .id(cita.getTrabajador().getId())
                .nombre(cita.getTrabajador().getNombre())
                .apellidos(cita.getTrabajador().getApellidos())
                .build();

        UsuarioResumenDto clienteDto = UsuarioResumenDto.builder()
                .id(cita.getCliente().getId())
                .nombre(cita.getCliente().getNombre())
                .apellidos(cita.getCliente().getApellidos())
                .email(cita.getCliente().getEmail())
                .telefono(cita.getCliente().getTelefono())
                .build();

        return CitaDto.builder()
                .id(cita.getId())
                .fechaHoraInicio(cita.getFechaHoraInicio())
                .fechaHoraFin(cita.getFechaHoraFin())
                .estado(cita.getEstado())
                .servicio(servicioDto)
                .trabajador(trabajadorDto)
                .cliente(clienteDto)
                .cobro(cita.getCobro() == null ? null : CobroDto.builder()
                        .importe(cita.getCobro().getImporte())
                        .metodoPago(cita.getCobro().getMetodoPago())
                        .fechaHora(cita.getCobro().getFechaHora())
                        .build())
                .build();
    }
}
