package com.SindiNails.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Lo cobrado por una cita (puede no coincidir con el precio del servicio), cómo y cuándo. */
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class Cobro {

    @Column(name = "cobro_importe", precision = 10, scale = 2)
    private BigDecimal importe;

    @Enumerated(EnumType.STRING)
    @Column(name = "cobro_metodo_pago")
    private MetodoPago metodoPago;

    @Column(name = "cobro_fecha_hora")
    private LocalDateTime fechaHora;
}
