package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.AgendaDto;
import com.SindiNails.backend.dto.BloqueoDto;
import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.dto.TrabajadorAdminDto;
import com.SindiNails.backend.dto.TurnoDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.PeriodoNoDisponible;
import com.SindiNails.backend.model.TipoBloqueo;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioPeriodoNoDisponible;
import com.SindiNails.backend.repository.RepositorioTrabajador;
import com.SindiNails.backend.repository.RepositorioTurno;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** La agenda del panel: todo lo de unos días (como mucho 31) en una sola respuesta. */
@Service
@RequiredArgsConstructor
public class AgendaService {

    static final int MAXIMO_DE_DIAS = 31;

    private final RepositorioTrabajador repositorioTrabajador;
    private final RepositorioTurno repositorioTurno;
    private final RepositorioPeriodoNoDisponible repositorioPeriodo;
    private final RepositorioCita repositorioCita;

    @Transactional(readOnly = true)
    public AgendaDto getAgenda(LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde)) {
            throw new PeticionNoValidaException("La fecha final no puede ser anterior a la inicial.");
        }
        if (ChronoUnit.DAYS.between(desde, hasta) >= MAXIMO_DE_DIAS) {
            throw new PeticionNoValidaException("La agenda abarca como mucho " + MAXIMO_DE_DIAS + " días.");
        }
        // La consulta llega al comienzo del día siguiente, y MySQL no admite el año 10000 (como los huecos).
        if (desde.getYear() < 1 || hasta.getYear() > 9998) {
            throw new PeticionNoValidaException("El año debe estar entre 1 y 9998.");
        }
        LocalDateTime inicio = desde.atStartOfDay();
        LocalDateTime fin = hasta.plusDays(1).atStartOfDay();

        List<Cita> citas = repositorioCita.findCitasSolapadasDeTodas(inicio, fin).stream()
                .sorted(Comparator.comparing(Cita::getFechaHoraInicio))
                .toList();
        Set<Long> conCitas = citas.stream().map(c -> c.getTrabajador().getId()).collect(Collectors.toSet());

        return new AgendaDto(
                repositorioTrabajador.findAll().stream()
                        .filter(t -> t.isActivo() || conCitas.contains(t.getId()))
                        .sorted(Comparator.comparing(t -> t.getId()))
                        .map(TrabajadorAdminDto::de)
                        .toList(),
                repositorioTurno.findByFechaBetweenOrderByFechaAscHoraInicioAsc(desde, hasta).stream()
                        .map(TurnoDto::de)
                        .toList(),
                periodos(TipoBloqueo.TRABAJADOR, inicio, fin),
                periodos(TipoBloqueo.GLOBAL, inicio, fin),
                citas.stream().map(CitaDto::de).toList());
    }

    private List<BloqueoDto> periodos(TipoBloqueo tipo, LocalDateTime inicio, LocalDateTime fin) {
        return repositorioPeriodo.findByTipoAndFechaHoraInicioBeforeAndFechaHoraFinAfter(tipo, fin, inicio).stream()
                .sorted(Comparator.comparing(PeriodoNoDisponible::getFechaHoraInicio))
                .map(BloqueoDto::de)
                .toList();
    }
}
