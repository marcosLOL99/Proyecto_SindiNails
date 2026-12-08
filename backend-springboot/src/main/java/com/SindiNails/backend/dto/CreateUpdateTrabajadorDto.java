package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.ColorDeTrabajadora;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

/** Crear o editar una trabajadora. La edición sustituye todos los campos, también sus servicios. */
@Data
public class CreateUpdateTrabajadorDto {

    @NotBlank(message = "El nombre no puede estar vacío.")
    private String nombre;

    @NotBlank(message = "Los apellidos no pueden estar vacíos.")
    private String apellidos;

    @NotNull(message = "El estado de actividad no puede ser nulo.")
    private Boolean activo;

    @NotNull(message = "Elige un color.")
    private ColorDeTrabajadora color;

    /** Los ids de los servicios que hace (puede no hacer ninguno). */
    @NotNull(message = "Indica los servicios que hace.")
    private List<Long> servicios;
}
