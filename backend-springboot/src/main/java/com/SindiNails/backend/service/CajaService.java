package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.CajaDto;
import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.MetodoPago;
import com.SindiNails.backend.repository.RepositorioCita;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** La caja del día del panel. Los importes se suman aquí, con BigDecimal, para no redondear dinero en el navegador. */
@Service
@RequiredArgsConstructor
public class CajaService {

    private final RepositorioCita repositorioCita;
    private final Clock clock;

    @Transactional(readOnly = true)
    public CajaDto getCaja(LocalDate dia) {
        // La consulta llega al comienzo del día siguiente, y MySQL no admite el año 10000 (como la agenda).
        if (dia.getYear() < 1 || dia.getYear() > 9998) {
            throw new PeticionNoValidaException("El año debe estar entre 1 y 9998.");
        }
        LocalDateTime inicio = dia.atStartOfDay();
        LocalDateTime fin = dia.plusDays(1).atStartOfDay();

        List<Cita> cobradas = repositorioCita.findCobradasEntre(inicio, fin);
        Map<MetodoPago, BigDecimal> totales = new EnumMap<>(MetodoPago.class);
        for (MetodoPago metodo : MetodoPago.values()) {
            totales.put(metodo, BigDecimal.ZERO);
        }
        for (Cita cita : cobradas) {
            totales.merge(cita.getCobro().getMetodoPago(), cita.getCobro().getImporte(), BigDecimal::add);
        }
        BigDecimal total = totales.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);

        LocalDateTime ahora = LocalDateTime.now(clock);
        LocalDateTime hasta = ahora.isBefore(fin) ? ahora : fin;
        return new CajaDto(cobradas.stream().map(CitaDto::de).toList(), totales, total,
                repositorioCita.findPorCobrar(inicio, hasta).stream().map(CitaDto::de).toList());
    }
}
