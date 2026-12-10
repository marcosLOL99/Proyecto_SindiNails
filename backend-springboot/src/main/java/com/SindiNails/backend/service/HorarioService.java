package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.DiaDeTrabajoDto;
import com.SindiNails.backend.dto.HorarioDto;
import com.SindiNails.backend.dto.TramoDto;
import com.SindiNails.backend.dto.TramoHabitualDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.TramoHabitual;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Turno;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioTrabajador;
import com.SindiNails.backend.repository.RepositorioTurno;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * El horario habitual de cada trabajadora y los días cambiados a mano (Fase 9).
 *
 * El horario genera los turnos de la trabajadora desde hoy hasta {@link #SEMANAS} semanas por delante; cada noche
 * {@link #completarTurnos()} añade los días que entran en esa ventana. Los días cambiados a mano no los toca el
 * horario hasta que se vuelve a él. Ningún cambio se guarda si deja fuera una cita sin cancelar y por empezar.
 * Todo cambio bloquea primero a la trabajadora, como una reserva (CitaService): van de uno en uno.
 */
@Service
@RequiredArgsConstructor
public class HorarioService {

    /** Cuántas semanas por delante tiene turnos cada trabajadora con horario (hoy incluido). */
    public static final int SEMANAS = 8;
    private static final int MAXIMO_DE_DIAS = 62;
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    private final RepositorioTrabajador trabajadores;
    private final RepositorioTurno turnos;
    private final RepositorioCita citas;
    private final java.time.Clock clock;

    @Transactional(readOnly = true)
    public HorarioDto getHorario(Long trabajadorId) {
        return HorarioDto.de(trabajadores.findById(trabajadorId).orElseThrow(() -> noExiste(trabajadorId)).getHorario());
    }

    /**
     * Sustituye el horario y rehace los turnos de la ventana y los de más adelante que ya tengan turnos (al volver al
     * habitual se pueden crear lejos), salvo los días cambiados a mano.
     */
    @Transactional
    public HorarioDto guardarHorario(Long trabajadorId, HorarioDto horario) {
        horario.tramos().stream().collect(Collectors.groupingBy(TramoHabitualDto::dia))
                .values().forEach(delDia -> validarTramos(delDia.stream()
                        .map(t -> new TramoDto(t.horaInicio(), t.horaFin())).toList()));
        Trabajador trabajadora = bloquear(trabajadorId);

        trabajadora.getHorario().clear();
        horario.tramos().forEach(t -> trabajadora.getHorario().add(new TramoHabitual(t.dia(), t.horaInicio(), t.horaFin())));

        Map<LocalDate, List<TramoDto>> dias = new TreeMap<>();
        LocalDate finDeLaVentana = LocalDate.now(clock).plusWeeks(SEMANAS);
        java.util.stream.Stream.concat(ventana(), turnos.findByTrabajadorIdAndFechaGreaterThanEqual(trabajadorId, finDeLaVentana)
                        .stream().map(Turno::getFecha))
                .filter(d -> !trabajadora.getDiasCambiados().contains(d))
                .forEach(d -> dias.put(d, tramosDelHorario(trabajadora, d)));
        rehacer(trabajadora, dias);
        return HorarioDto.de(trabajadora.getHorario());
    }

    /** Cambia un día a mano (sin tramos: ese día no trabaja); el horario habitual ya no lo toca. */
    @Transactional
    public DiaDeTrabajoDto cambiarDia(Long trabajadorId, LocalDate fecha, List<TramoDto> tramos) {
        validarTramos(tramos);
        validarDiaQueSeCambia(fecha);
        Trabajador trabajadora = bloquear(trabajadorId);
        trabajadora.getDiasCambiados().add(fecha);
        rehacer(trabajadora, Map.of(fecha, tramos));
        return new DiaDeTrabajoDto(fecha, ordenados(tramos), true);
    }

    /** Deshace el cambio a mano de un día: vuelve a tener los tramos de su horario habitual. */
    @Transactional
    public DiaDeTrabajoDto volverAlHorarioHabitual(Long trabajadorId, LocalDate fecha) {
        validarDiaQueSeCambia(fecha);
        Trabajador trabajadora = bloquear(trabajadorId);
        trabajadora.getDiasCambiados().remove(fecha);
        List<TramoDto> tramos = tramosDelHorario(trabajadora, fecha);
        rehacer(trabajadora, Map.of(fecha, tramos));
        return new DiaDeTrabajoDto(fecha, tramos, false);
    }

    /** Los días de la trabajadora entre las dos fechas (las dos incluidas, como mucho 62), con sus turnos. */
    @Transactional(readOnly = true)
    public List<DiaDeTrabajoDto> getDias(Long trabajadorId, LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde)) {
            throw new PeticionNoValidaException("La fecha final no puede ser anterior a la inicial.");
        }
        if (ChronoUnit.DAYS.between(desde, hasta) >= MAXIMO_DE_DIAS) {
            throw new PeticionNoValidaException("Como mucho " + MAXIMO_DE_DIAS + " días.");
        }
        validarAnio(desde);
        validarAnio(hasta);
        Trabajador trabajadora = trabajadores.findById(trabajadorId).orElseThrow(() -> noExiste(trabajadorId));
        Map<LocalDate, List<TramoDto>> porDia = turnos
                .findByTrabajadorIdAndFechaBetweenOrderByFechaAscHoraInicioAsc(trabajadorId, desde, hasta).stream()
                .collect(Collectors.groupingBy(Turno::getFecha,
                        Collectors.mapping(t -> new TramoDto(t.getHoraInicio(), t.getHoraFin()), Collectors.toList())));
        return desde.datesUntil(hasta.plusDays(1))
                .map(d -> new DiaDeTrabajoDto(d, porDia.getOrDefault(d, List.of()), trabajadora.getDiasCambiados().contains(d)))
                .toList();
    }

    /**
     * Completa la ventana de quien tiene horario: cada día de la ventana sin turnos y sin cambiar a mano recibe los
     * tramos de su horario. Solo añade turnos (nunca deja una cita fuera) y no duplica: se puede repetir.
     */
    @Transactional
    public void completarTurnos() {
        List<LocalDate> ventana = ventana().toList();
        for (Trabajador trabajadora : trabajadores.findAllBloqueando()) {
            // Sin horario no hay de dónde sacarlos; quien no puede recibir citas no los necesita.
            if (trabajadora.getHorario().isEmpty() || !trabajadora.isActivo()) {
                continue;
            }
            Set<LocalDate> conTurnos = turnos.findByTrabajadorIdAndFechaBetweenOrderByFechaAscHoraInicioAsc(
                    trabajadora.getId(), ventana.get(0), ventana.get(ventana.size() - 1)).stream()
                    .map(Turno::getFecha).collect(Collectors.toSet());
            List<Turno> nuevos = new ArrayList<>();
            ventana.stream()
                    .filter(d -> !conTurnos.contains(d) && !trabajadora.getDiasCambiados().contains(d))
                    .forEach(d -> tramosDelHorario(trabajadora, d)
                            .forEach(t -> nuevos.add(new Turno(null, trabajadora, d, t.horaInicio(), t.horaFin()))));
            turnos.saveAll(nuevos);
        }
    }

    /** Sustituye los turnos de esos días por sus tramos, si ninguna cita sin cancelar y por empezar queda fuera. */
    private void rehacer(Trabajador trabajadora, Map<LocalDate, List<TramoDto>> dias) {
        if (dias.isEmpty()) {
            return;
        }
        LocalDate primero = dias.keySet().stream().min(Comparator.naturalOrder()).orElseThrow();
        LocalDate ultimo = dias.keySet().stream().max(Comparator.naturalOrder()).orElseThrow();
        LocalDateTime ahora = LocalDateTime.now(clock);

        List<Cita> fuera = citas.findCitasSolapadas(trabajadora.getId(), primero.atStartOfDay(), ultimo.plusDays(1).atStartOfDay())
                .stream()
                .filter(c -> c.getFechaHoraInicio().isAfter(ahora))
                .filter(c -> {
                    List<TramoDto> tramos = dias.get(c.getFechaHoraInicio().toLocalDate());
                    return tramos != null && tramos.stream().noneMatch(t -> cubre(t, c));
                })
                .sorted(Comparator.comparing(Cita::getFechaHoraInicio))
                .toList();
        if (!fuera.isEmpty()) {
            throw new ReglaDeNegocioException("Hay citas que quedarían fuera del horario: " + enLista(fuera)
                    + ". Muévelas o cancélalas antes.");
        }

        turnos.deleteAll(turnos.findByTrabajadorIdAndFechaBetweenOrderByFechaAscHoraInicioAsc(trabajadora.getId(), primero, ultimo)
                .stream().filter(t -> dias.containsKey(t.getFecha())).toList());
        turnos.flush();
        List<Turno> nuevos = new ArrayList<>();
        dias.forEach((fecha, tramos) -> tramos.forEach(t ->
                nuevos.add(new Turno(null, trabajadora, fecha, t.horaInicio(), t.horaFin()))));
        turnos.saveAll(nuevos);
    }

    /** La cita entera dentro del tramo, sin pasar al día siguiente. */
    private static boolean cubre(TramoDto tramo, Cita cita) {
        return cita.getFechaHoraFin().toLocalDate().equals(cita.getFechaHoraInicio().toLocalDate())
                && !cita.getFechaHoraInicio().toLocalTime().isBefore(tramo.horaInicio())
                && !cita.getFechaHoraFin().toLocalTime().isAfter(tramo.horaFin());
    }

    /** "el 22/01 a las 18:00 y el 29/01 a las 17:00" */
    private static String enLista(List<Cita> fuera) {
        List<String> partes = fuera.stream()
                .map(c -> "el " + c.getFechaHoraInicio().format(DIA) + " a las " + c.getFechaHoraInicio().format(HORA))
                .toList();
        if (partes.size() == 1) {
            return partes.get(0);
        }
        return String.join(", ", partes.subList(0, partes.size() - 1)) + " y " + partes.get(partes.size() - 1);
    }

    /** Desde hoy, {@link #SEMANAS} semanas. */
    private java.util.stream.Stream<LocalDate> ventana() {
        LocalDate hoy = LocalDate.now(clock);
        return hoy.datesUntil(hoy.plusWeeks(SEMANAS));
    }

    private static List<TramoDto> tramosDelHorario(Trabajador trabajadora, LocalDate fecha) {
        DayOfWeek dia = fecha.getDayOfWeek();
        return ordenados(trabajadora.getHorario().stream().filter(t -> t.getDia() == dia)
                .map(t -> new TramoDto(t.getHoraInicio(), t.getHoraFin())).toList());
    }

    private static List<TramoDto> ordenados(List<TramoDto> tramos) {
        return tramos.stream().sorted(Comparator.comparing(TramoDto::horaInicio)).toList();
    }

    /** Un día que se cambia a mano o vuelve al habitual: de un año válido y no pasado (sus turnos cuentan en los informes). */
    private void validarDiaQueSeCambia(LocalDate fecha) {
        validarAnio(fecha);
        if (fecha.isBefore(LocalDate.now(clock))) {
            throw new ReglaDeNegocioException("Los días pasados no se cambian.");
        }
    }

    /** Las consultas de un día llegan al comienzo del siguiente, y MySQL no admite el año 10000. */
    private static void validarAnio(LocalDate fecha) {
        if (fecha.getYear() < 1 || fecha.getYear() > 9998) {
            throw new PeticionNoValidaException("El año debe estar entre 1 y 9998.");
        }
    }

    /** Cada tramo acaba después de empezar y no pisa otro del mismo día (contiguos sí). */
    private static void validarTramos(List<TramoDto> delDia) {
        List<TramoDto> tramos = new ArrayList<>(delDia);
        for (TramoDto t : tramos) {
            if (!t.horaFin().isAfter(t.horaInicio())) {
                throw new PeticionNoValidaException("Cada tramo tiene que acabar después de empezar.");
            }
        }
        tramos.sort(Comparator.comparing(TramoDto::horaInicio));
        for (int i = 1; i < tramos.size(); i++) {
            LocalTime finAnterior = tramos.get(i - 1).horaFin();
            if (tramos.get(i).horaInicio().isBefore(finAnterior)) {
                throw new PeticionNoValidaException("Dos tramos del mismo día no pueden solaparse.");
            }
        }
    }

    private Trabajador bloquear(Long trabajadorId) {
        return trabajadores.findByIdBloqueando(trabajadorId).orElseThrow(() -> noExiste(trabajadorId));
    }

    private static ResourceNotFoundException noExiste(Long trabajadorId) {
        return new ResourceNotFoundException("Trabajador no encontrado con id: " + trabajadorId);
    }
}
