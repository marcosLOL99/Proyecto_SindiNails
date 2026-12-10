package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.AvisosDto;
import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.dto.TrabajadorAdminDto;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioTrabajador;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;

/** Los avisos del resumen del panel. */
@Service
@RequiredArgsConstructor
public class AvisosService {

    /** Cuántos días atrás se buscan citas sin cerrar. */
    static final int DIAS_ATRAS = 30;

    private final RepositorioCita repositorioCita;
    private final RepositorioTrabajador repositorioTrabajador;
    private final Clock clock;

    @Transactional(readOnly = true)
    public AvisosDto getAvisos() {
        LocalDateTime ahora = LocalDateTime.now(clock);
        LocalDate hoy = ahora.toLocalDate();
        // Las de hoy ya empezadas son «por cobrar» en la caja del día: aquí, solo las de los días anteriores.
        var sinCerrar = repositorioCita.findPorCobrar(hoy.minusDays(DIAS_ATRAS).atStartOfDay(), hoy.atStartOfDay(), ahora)
                .stream().map(CitaDto::de).toList();
        var sinHorario = repositorioTrabajador.findAllByActivoTrue().stream()
                .filter(t -> t.getHorario().isEmpty())
                .sorted(Comparator.comparing(Trabajador::getId))
                .map(TrabajadorAdminDto::de)
                .toList();
        return new AvisosDto(sinCerrar, sinHorario);
    }
}
