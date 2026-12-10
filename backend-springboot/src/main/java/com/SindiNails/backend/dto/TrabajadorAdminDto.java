package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.ColorDeTrabajadora;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;

import java.util.List;

/**
 * Una trabajadora tal como la ve la administración (la vista pública es TrabajadorDto, sin "activo"): también su
 * color en la agenda y los ids de los servicios que hace, de menor a mayor.
 */
public record TrabajadorAdminDto(Long id, String nombre, String apellidos, boolean activo,
                                 ColorDeTrabajadora color, List<Long> servicios) {

    public static TrabajadorAdminDto de(Trabajador trabajador) {
        return new TrabajadorAdminDto(trabajador.getId(), trabajador.getNombre(), trabajador.getApellidos(),
                trabajador.isActivo(), trabajador.getColor(),
                trabajador.getServicios().stream().map(ServicioLocal::getId).sorted().toList());
    }
}
