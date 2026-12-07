package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.MetodoPago;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * La caja de un día: las citas cobradas ese día (por la hora del cobro), los totales por método de pago (todos,
 * aunque sumen cero) y las citas de ese día que ya han empezado y quedan por cobrar.
 */
public record CajaDto(List<CitaDto> cobros, Map<MetodoPago, BigDecimal> totalesPorMetodo, BigDecimal total,
                      List<CitaDto> porCobrar) {
}
