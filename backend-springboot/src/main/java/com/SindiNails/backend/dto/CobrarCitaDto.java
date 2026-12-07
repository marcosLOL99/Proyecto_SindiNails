package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.MetodoPago;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/** Lo que se cobra por una cita: puede no coincidir con el precio del servicio, y puede ser 0. */
@Data
public class CobrarCitaDto {

    @NotNull(message = "El importe es obligatorio.")
    @DecimalMin(value = "0", message = "El importe no puede ser negativo.")
    @Digits(integer = 8, fraction = 2, message = "El importe no puede tener más de dos decimales.")
    private BigDecimal importe;

    @NotNull(message = "El método de pago es obligatorio.")
    private MetodoPago metodoPago;
}
