package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.AgrupacionDeIngresos;
import com.SindiNails.backend.dto.InformeDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.PeriodoNoDisponible;
import com.SindiNails.backend.model.TipoBloqueo;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Turno;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioPeriodoNoDisponible;
import com.SindiNails.backend.repository.RepositorioTurno;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Collator;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Los informes del panel: lo cobrado (por el día del cobro, como la caja), las citas del periodo (por el día en que
 * empiezan), los servicios más pedidos, la ocupación y lo cobrado por trabajadora y las clientas nuevas y habituales.
 * Los importes se suman aquí, con BigDecimal.
 */
@Service
@RequiredArgsConstructor
public class InformeService {

    /** Como mucho un año (bisiesto incluido). */
    static final int DIAS_COMO_MUCHO = 366;

    private static final Comparator<String> POR_NOMBRE = Collator.getInstance(Locale.forLanguageTag("es"))::compare;

    private final RepositorioCita repositorioCita;
    private final RepositorioTurno repositorioTurno;
    private final RepositorioPeriodoNoDisponible repositorioPeriodos;
    private final Clock clock;

    @Transactional(readOnly = true)
    public InformeDto getInforme(LocalDate desde, LocalDate hasta, AgrupacionDeIngresos agrupar) {
        validarPeriodo(desde, hasta);
        LocalDateTime inicio = desde.atStartOfDay();
        LocalDateTime fin = hasta.plusDays(1).atStartOfDay();

        List<Cita> cobradas = repositorioCita.findCobradasEntre(inicio, fin);
        List<Cita> delPeriodo = repositorioCita.findQueEmpiezanEntre(inicio, fin);
        List<Cita> queOcupan = delPeriodo.stream().filter(InformeService::ocupaSuHueco).toList();
        List<Turno> turnos = repositorioTurno.findByFechaBetweenOrderByFechaAscHoraInicioAsc(desde, hasta);

        List<InformeDto.Trabajadora> trabajadoras = porTrabajadora(cobradas, queOcupan, turnos, inicio, fin);
        long minutosConCita = trabajadoras.stream().mapToLong(InformeDto.Trabajadora::minutosConCita).sum();
        long minutosDeTurno = trabajadoras.stream().mapToLong(InformeDto.Trabajadora::minutosDeTurno).sum();

        return new InformeDto(
                sumar(cobradas), cobradas.size(),
                ingresos(cobradas, desde, hasta, agrupar),
                new InformeDto.Citas(delPeriodo.size(), contar(delPeriodo, EstadoCita.CANCELADA),
                        contar(delPeriodo, EstadoCita.NO_PRESENTADA)),
                ocupacion(minutosConCita, minutosDeTurno),
                serviciosMasPedidos(delPeriodo),
                trabajadoras,
                clientas(delPeriodo, desde));
    }

    private static void validarPeriodo(LocalDate desde, LocalDate hasta) {
        // Las consultas llegan al comienzo del día siguiente, y MySQL no admite el año 10000 (como la caja).
        for (LocalDate dia : List.of(desde, hasta)) {
            if (dia.getYear() < 1 || dia.getYear() > 9998) {
                throw new PeticionNoValidaException("El año debe estar entre 1 y 9998.");
            }
        }
        if (hasta.isBefore(desde)) {
            throw new PeticionNoValidaException("El periodo tiene que acabar el mismo día que empieza o después.");
        }
        if (ChronoUnit.DAYS.between(desde, hasta) + 1 > DIAS_COMO_MUCHO) {
            throw new PeticionNoValidaException("El periodo puede durar como mucho " + DIAS_COMO_MUCHO + " días.");
        }
    }

    /** Las que ocupan su hueco: ni canceladas ni «No vino». */
    private static boolean ocupaSuHueco(Cita cita) {
        return cita.getEstado() != EstadoCita.CANCELADA && cita.getEstado() != EstadoCita.NO_PRESENTADA;
    }

    private static int contar(List<Cita> citas, EstadoCita estado) {
        return (int) citas.stream().filter(c -> c.getEstado() == estado).count();
    }

    private static BigDecimal sumar(List<Cita> cobradas) {
        return cobradas.stream().map(c -> c.getCobro().getImporte()).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static Double ocupacion(long minutosConCita, long minutosDeTurno) {
        return minutosDeTurno == 0 ? null : (double) minutosConCita / minutosDeTurno;
    }

    /** Lo cobrado en cada día (o mes) del periodo, también los que no tienen cobros. */
    private static List<InformeDto.Ingreso> ingresos(List<Cita> cobradas, LocalDate desde, LocalDate hasta,
                                                     AgrupacionDeIngresos agrupar) {
        Map<LocalDate, List<Cita>> porTramo = new TreeMap<>();
        for (LocalDate dia = desde; !dia.isAfter(hasta); dia = dia.plusDays(1)) {
            porTramo.putIfAbsent(tramoDe(dia, agrupar), new ArrayList<>());
        }
        cobradas.forEach(c -> porTramo.get(tramoDe(c.getCobro().getFechaHora().toLocalDate(), agrupar)).add(c));
        return porTramo.entrySet().stream()
                .map(e -> new InformeDto.Ingreso(e.getKey(), sumar(e.getValue()), e.getValue().size()))
                .toList();
    }

    private static LocalDate tramoDe(LocalDate dia, AgrupacionDeIngresos agrupar) {
        return agrupar == AgrupacionDeIngresos.MES ? YearMonth.from(dia).atDay(1) : dia;
    }

    /** Los servicios con citas sin cancelar, del más pedido al menos; con las mismas, por nombre. */
    private static List<InformeDto.Servicio> serviciosMasPedidos(List<Cita> delPeriodo) {
        Map<Long, List<Cita>> porServicio = delPeriodo.stream()
                .filter(c -> c.getEstado() != EstadoCita.CANCELADA)
                .collect(Collectors.groupingBy(c -> c.getServicio().getId()));
        return porServicio.values().stream()
                .map(citas -> new InformeDto.Servicio(citas.get(0).getServicio().getId(),
                        citas.get(0).getServicio().getNombre(), citas.size()))
                .sorted(Comparator.comparingInt(InformeDto.Servicio::citas).reversed()
                        .thenComparing(InformeDto.Servicio::nombre, POR_NOMBRE))
                .toList();
    }

    /** Cada trabajadora con turnos, citas que ocupan su hueco o cobros en el periodo, por id. */
    private List<InformeDto.Trabajadora> porTrabajadora(List<Cita> cobradas, List<Cita> queOcupan, List<Turno> turnos,
                                                        LocalDateTime inicio, LocalDateTime fin) {
        Map<Long, Trabajador> trabajadoras = new TreeMap<>();
        cobradas.forEach(c -> trabajadoras.putIfAbsent(c.getTrabajador().getId(), c.getTrabajador()));
        queOcupan.forEach(c -> trabajadoras.putIfAbsent(c.getTrabajador().getId(), c.getTrabajador()));
        turnos.forEach(t -> trabajadoras.putIfAbsent(t.getTrabajador().getId(), t.getTrabajador()));

        List<PeriodoNoDisponible> cierres =
                repositorioPeriodos.findByTipoAndFechaHoraInicioBeforeAndFechaHoraFinAfter(TipoBloqueo.GLOBAL, fin, inicio);
        Map<Long, List<PeriodoNoDisponible>> ausencias = repositorioPeriodos
                .findByTipoAndFechaHoraInicioBeforeAndFechaHoraFinAfter(TipoBloqueo.TRABAJADOR, fin, inicio).stream()
                .collect(Collectors.groupingBy(p -> p.getTrabajador().getId()));

        return trabajadoras.values().stream().map(t -> {
            List<Cita> suyas = queOcupan.stream().filter(c -> c.getTrabajador().getId().equals(t.getId())).toList();
            long conCita = suyas.stream()
                    .mapToLong(c -> Duration.between(c.getFechaHoraInicio(), c.getFechaHoraFin()).toMinutes()).sum();
            List<PeriodoNoDisponible> fuera = new ArrayList<>(cierres);
            fuera.addAll(ausencias.getOrDefault(t.getId(), List.of()));
            long deTurno = turnos.stream().filter(turno -> turno.getTrabajador().getId().equals(t.getId()))
                    .mapToLong(turno -> minutosDisponibles(turno, fuera)).sum();
            BigDecimal cobrado = sumar(cobradas.stream()
                    .filter(c -> c.getTrabajador().getId().equals(t.getId())).toList());
            return new InformeDto.Trabajadora(t.getId(), t.getNombre(), t.getApellidos(), t.getColor(), suyas.size(),
                    conCita, deTurno, ocupacion(conCita, deTurno), cobrado);
        }).toList();
    }

    /** Los minutos del turno que no caen en una ausencia de la trabajadora ni en un cierre del salón. */
    private static long minutosDisponibles(Turno turno, List<PeriodoNoDisponible> fuera) {
        LocalDateTime inicio = turno.getFecha().atTime(turno.getHoraInicio());
        LocalDateTime fin = turno.getFecha().atTime(turno.getHoraFin());
        // Lo que se pierde: los periodos recortados al turno, unidos para no restar dos veces lo que se pisa.
        List<LocalDateTime[]> recortes = fuera.stream()
                .filter(p -> p.getFechaHoraInicio().isBefore(fin) && p.getFechaHoraFin().isAfter(inicio))
                .map(p -> new LocalDateTime[]{max(p.getFechaHoraInicio(), inicio), min(p.getFechaHoraFin(), fin)})
                .sorted(Comparator.comparing((LocalDateTime[] r) -> r[0]))
                .toList();
        long perdidos = 0;
        LocalDateTime hastaDonde = inicio;
        for (LocalDateTime[] r : recortes) {
            LocalDateTime desde = max(r[0], hastaDonde);
            if (r[1].isAfter(desde)) {
                perdidos += Duration.between(desde, r[1]).toMinutes();
                hastaDonde = r[1];
            }
        }
        return Duration.between(inicio, fin).toMinutes() - perdidos;
    }

    private static LocalDateTime max(LocalDateTime a, LocalDateTime b) {
        return a.isAfter(b) ? a : b;
    }

    private static LocalDateTime min(LocalDateTime a, LocalDateTime b) {
        return a.isBefore(b) ? a : b;
    }

    /** Las clientas que vinieron en el periodo (cita completada y ya empezada), nuevas o habituales. */
    private InformeDto.Clientas clientas(List<Cita> delPeriodo, LocalDate desde) {
        LocalDateTime ahora = LocalDateTime.now(clock);
        Set<Long> vinieron = delPeriodo.stream()
                .filter(c -> c.getEstado() == EstadoCita.COMPLETADA && !c.getFechaHoraInicio().isAfter(ahora))
                .map(c -> c.getCliente().getId())
                .collect(Collectors.toSet());
        if (vinieron.isEmpty()) {
            return new InformeDto.Clientas(0, 0);
        }
        Map<Long, LocalDateTime> primeraVisita = new LinkedHashMap<>();
        repositorioCita.findPrimerasVisitas(vinieron, ahora)
                .forEach(fila -> primeraVisita.put((Long) fila[0], (LocalDateTime) fila[1]));
        int nuevas = (int) primeraVisita.values().stream().filter(v -> !v.isBefore(desde.atStartOfDay())).count();
        return new InformeDto.Clientas(nuevas, primeraVisita.size() - nuevas);
    }
}
