package com.SindiNails.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Crear o renombrar una categoría del catálogo. */
@Data
public class CreateUpdateTipoServicioDto {

    @NotBlank(message = "El nombre no puede estar vacío.")
    @Size(max = 255, message = "El nombre no puede pasar de 255 caracteres.")
    private String nombre;
}
