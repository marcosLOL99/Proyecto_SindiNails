package com.SindiNails.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateUpdateServicioDto {
    // Las columnas son VARCHAR(255): más largo, MySQL lo rechazaría con un 500.
    @NotBlank(message = "El nombre no puede estar vacío.")
    @Size(max = 255, message = "El nombre no puede pasar de 255 caracteres.")
    private String nombre;

    @Size(max = 255, message = "La descripción no puede pasar de 255 caracteres.")
    private String descripcion;

    @NotNull(message = "El precio no puede ser nulo.")
    @Min(value = 0, message = "El precio no puede ser negativo.")
    private Double precio;

    @NotNull(message = "La duración no puede ser nula.")
    @Min(value = 1, message = "La duración debe ser de al menos 1 minuto.")
    private Integer duracionEnMinutos;

    @NotNull(message = "El ID del tipo de servicio no puede ser nulo.")
    private Long tipoServicioId;

    /** Oculto a las clientas. Sin él, el servicio queda visible (la edición sustituye todos los campos). */
    private boolean oculto;
}
