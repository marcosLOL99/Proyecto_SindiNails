package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.ServicioLocal;

/** Un servicio tal como lo ve el panel: como en el catálogo público, y además si está oculto a las clientas. */
public record ServicioAdminDto(Long id, String nombre, String descripcion, double precio, int duracionEnMinutos,
                               TipoServicioDto tipoServicio, boolean oculto) {

    public static ServicioAdminDto de(ServicioLocal servicio) {
        return new ServicioAdminDto(servicio.getId(), servicio.getNombre(), servicio.getDescripcion(),
                servicio.getPrecio(), servicio.getDuracionEnMinutos(),
                servicio.getTipoServicio() == null ? null : TipoServicioDto.de(servicio.getTipoServicio()),
                servicio.isOculto());
    }
}
