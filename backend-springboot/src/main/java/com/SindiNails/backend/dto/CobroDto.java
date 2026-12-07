package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.MetodoPago;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** El cobro de una cita: lo cobrado, cómo y cuándo. */
@Data
@Builder
public class CobroDto {
    private BigDecimal importe;
    private MetodoPago metodoPago;
    private LocalDateTime fechaHora;
}
