package com.SindiNails.backend.service;


import com.SindiNails.backend.dto.*;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.*;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioServicios;
import com.SindiNails.backend.repository.RepositorioTrabajador;
import com.SindiNails.backend.repository.RepositorioPeriodoNoDisponible;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.repository.RepositorioTurno;
import org.springframework.dao.DataIntegrityViolationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
public class CitaService {

    private final RepositorioCita repositorioCita;
    private final RepositorioTrabajador repositorioTrabajador;
    private final RepositorioServicios repositorioServicios;
    private final RepositorioUsuario repositorioUsuario;
    private final RepositorioPeriodoNoDisponible periodoNoDisponibleRepository;
    private final RepositorioTurno turnoRepository;
    private final Clock clock;

    private static final int DIAS_DE_LA_REJILLA = 42;

    /**
     * Reserva de una clienta: como la del salón, pero no con un servicio oculto ni con una trabajadora que no lo
     * hace (Fase 9). Si el servicio no existe, sigue siendo 404.
     */
    @Transactional
    public CitaDto createCita(CreateCitaDto createCitaDto, Usuario cliente) {
        Trabajador trabajador = bloquearTrabajadora(createCitaDto.getIdTrabajador());
        var servicio = repositorioServicios.findById(createCitaDto.getIdServicio());
        if (servicio.map(ServicioLocal::isOculto).orElse(false)) {
            throw new ReglaDeNegocioException("Este servicio no se puede reservar.");
        }
        if (servicio.isPresent() && !repositorioTrabajador.existsByIdAndServicios_Id(trabajador.getId(), servicio.get().getId())) {
            throw new ReglaDeNegocioException("Esta trabajadora no hace este servicio.");
        }
        return crearCita(createCitaDto, cliente, trabajador);
    }

    private CitaDto crearCita(CreateCitaDto createCitaDto, Usuario cliente, Trabajador trabajador) {
        Reserva reserva = prepararReserva(createCitaDto);
        agendaDe(trabajador, reserva.inicio(), reserva.fin(), null).rechazo(reserva.inicio(), reserva.fin())
                .ifPresent(rechazo -> {
                    throw new ReglaDeNegocioException(mensaje(rechazo,
                            "El trabajador no está disponible en el horario seleccionado."));
                });

        Cita nuevaCita = Cita.builder()
                .cliente(cliente)
                .trabajador(trabajador)
                .servicio(reserva.servicio())
                .fechaHoraInicio(reserva.inicio())
                .fechaHoraFin(reserva.fin())
                .estado(EstadoCita.CONFIRMADA)
                .build();

        Cita citaGuardada;
        try {
            citaGuardada = repositorioCita.saveAndFlush(nuevaCita);
        } catch (DataIntegrityViolationException e) {
            // La clienta o el servicio se han borrado mientras se reservaba (la trabajadora está bloqueada).
            throw new ReglaDeNegocioException("No se ha podido guardar la cita: la clienta o el servicio ya no existen.");
        }
        return CitaDto.de(citaGuardada);
    }

    @Transactional
    public CitaDto createCitaByAdmin(AdminCreateCitaDto createCitaDto) {
        Trabajador trabajador = bloquearTrabajadora(createCitaDto.getIdTrabajador());
        Usuario cliente = repositorioUsuario.findById(createCitaDto.getIdCliente())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Clienta no encontrada con id: " + createCitaDto.getIdCliente()));

        return crearCita(createCitaDto, cliente, trabajador);
    }

    @Transactional
    public CitaDto updateCita(Long citaId, CreateCitaDto updateCitaDto) {
        Trabajador trabajador = bloquearTrabajadora(updateCitaDto.getIdTrabajador());
        Cita citaExistente = buscarCita(citaId);
        if (citaExistente.getEstado() == EstadoCita.CANCELADA) {
            throw new ReglaDeNegocioException("No se puede modificar una cita cancelada.");
        }

        Reserva reserva = prepararReserva(updateCitaDto);
        // Corregir una cita que ya ha empezado (servicio, trabajadora) sin cambiar su hora se permite aunque la
        // trabajadora ya no esté activa o no tenga turno. Una cita futura cumple siempre las reglas de horario,
        // también si mantiene la hora: si no, podría quedar fuera de turno o dentro de una ausencia.
        // El solape con otras citas se comprueba siempre.
        boolean correccionDeCitaPasada = reserva.inicio().equals(citaExistente.getFechaHoraInicio())
                && citaExistente.getFechaHoraInicio().isBefore(LocalDateTime.now(clock));
        String citaSolapada = "El trabajador no está disponible en el nuevo horario seleccionado.";
        AgendaDelDia agenda = agendaDe(trabajador, reserva.inicio(), reserva.fin(), citaId);
        if (correccionDeCitaPasada) {
            if (agenda.solapaConUnaCita(reserva.inicio(), reserva.fin())) {
                throw new ReglaDeNegocioException(citaSolapada);
            }
        } else {
            agenda.rechazo(reserva.inicio(), reserva.fin()).ifPresent(rechazo -> {
                throw new ReglaDeNegocioException(mensaje(rechazo, citaSolapada));
            });
        }

        citaExistente.setTrabajador(trabajador);
        citaExistente.setServicio(reserva.servicio());
        citaExistente.setFechaHoraInicio(reserva.inicio());
        citaExistente.setFechaHoraFin(reserva.fin());

        Cita citaActualizada = repositorioCita.save(citaExistente);
        return CitaDto.de(citaActualizada);
    }

    /** El servicio pedido y la franja que ocupa la cita: empieza a la hora pedida y dura lo que el servicio. */
    private record Reserva(ServicioLocal servicio, LocalDateTime inicio, LocalDateTime fin) {
    }

    private Reserva prepararReserva(CreateCitaDto dto) {
        validarAnio(dto.getFechaHoraInicio().getYear());
        ServicioLocal servicio = repositorioServicios.findById(dto.getIdServicio())
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con id: " + dto.getIdServicio()));
        LocalDateTime inicio = dto.getFechaHoraInicio();
        return new Reserva(servicio, inicio, inicio.plusMinutes(servicio.getDuracionEnMinutos()));
    }

    /**
     * Hasta 9998: las consultas de un día llegan hasta el comienzo del siguiente (la rejilla de diciembre, hasta enero),
     * y MySQL no admite fechas del año 10000.
     */
    private static void validarAnio(int anio) {
        if (anio < 1 || anio > 9998) {
            throw new PeticionNoValidaException("El año debe estar entre 1 y 9998.");
        }
    }

    /**
     * Primera consulta de toda transacción que reserva o mueve una cita: bloquea la fila de la trabajadora hasta el
     * final, así dos reservas suyas no comprueban el solape a la vez. Tiene que ir antes de cualquier otra lectura:
     * en MySQL (REPEATABLE READ) la primera lectura normal fija la foto de los datos, y si fuera antes del bloqueo
     * la transacción que espera no vería la cita que la otra acaba de guardar.
     */
    private Trabajador bloquearTrabajadora(Long trabajadorId) {
        return repositorioTrabajador.findByIdBloqueando(trabajadorId)
                .orElseThrow(() -> new ResourceNotFoundException("Trabajador no encontrado con id: " + trabajadorId));
    }

    /**
     * La agenda del día en que empieza la cita, con todo lo que puede pisarla. Si la cita acaba otro día (solo
     * puede pasar al corregir una cita pasada), también se cargan las citas hasta su fin.
     *
     * @param citaQueSeMueve la cita que se está moviendo (no se solapa consigo misma), o null al reservar
     */
    private AgendaDelDia agendaDe(Trabajador trabajador, LocalDateTime inicio, LocalDateTime fin, Long citaQueSeMueve) {
        LocalDate fecha = inicio.toLocalDate();
        LocalDateTime finDelDia = fecha.plusDays(1).atStartOfDay();
        LocalDateTime hasta = fin.isAfter(finDelDia) ? fin : finDelDia;
        List<Cita> citas = citasQueOcupan(trabajador.getId(), fecha.atStartOfDay(), hasta).stream()
                .filter(cita -> !cita.getId().equals(citaQueSeMueve))
                .toList();
        return new AgendaDelDia(fecha, trabajador.isActivo(),
                turnoRepository.findByTrabajadorIdAndFechaOrderByHoraInicioAsc(trabajador.getId(), fecha),
                citas, bloqueos(trabajador.getId(), fecha.atStartOfDay(), hasta), LocalDateTime.now(clock));
    }

    /** Las citas de la trabajadora que ocupan su hueco en ese periodo: ni las canceladas ni las «No vino». */
    private List<Cita> citasQueOcupan(Long trabajadorId, LocalDateTime desde, LocalDateTime hasta) {
        return repositorioCita.findCitasSolapadas(trabajadorId, desde, hasta);
    }

    /** Las ausencias de la trabajadora y los bloqueos globales que pisan el periodo. */
    private List<PeriodoNoDisponible> bloqueos(Long trabajadorId, LocalDateTime desde, LocalDateTime hasta) {
        List<PeriodoNoDisponible> bloqueos = new ArrayList<>(periodoNoDisponibleRepository
                .findByTipoAndFechaHoraInicioBeforeAndFechaHoraFinAfter(TipoBloqueo.GLOBAL, hasta, desde));
        bloqueos.addAll(periodoNoDisponibleRepository
                .findByTrabajadorIdAndFechaHoraInicioBeforeAndFechaHoraFinAfter(trabajadorId, hasta, desde));
        return bloqueos;
    }

    /** El mensaje de error de cada rechazo; el del solape cambia entre reservar y mover. */
    private static String mensaje(AgendaDelDia.Rechazo rechazo, String citaSolapada) {
        return switch (rechazo) {
            case EN_EL_PASADO -> "No se puede reservar una cita en el pasado.";
            case TRABAJADORA_INACTIVA -> "La trabajadora seleccionada no está activa.";
            case FUERA_DE_TURNO -> "La trabajadora no trabaja en el horario seleccionado.";
            case BLOQUEADO -> "El horario seleccionado está bloqueado.";
            case SOLAPA_CON_UNA_CITA -> citaSolapada;
        };
    }

    public void deleteCita(Long citaId) {
        if (!repositorioCita.existsById(citaId)) {
            throw new ResourceNotFoundException("Cita no encontrada con id: " + citaId);
        }
        repositorioCita.deleteById(citaId);
    }

    /** El salón cancela (la clienta ha llamado): sin la regla de las 12 horas, pero no una cita ya empezada o cobrada. */
    @Transactional
    public CitaDto cancelarDesdeElSalon(Long citaId) {
        Cita cita = buscarCita(citaId);
        if (cita.getEstado() == EstadoCita.CANCELADA) {
            throw new ReglaDeNegocioException("La cita ya está cancelada.");
        }
        if (cita.getCobro() != null) {
            throw new ReglaDeNegocioException("La cita ya está cobrada.");
        }
        if (!cita.getFechaHoraInicio().isAfter(LocalDateTime.now(clock))) {
            throw new ReglaDeNegocioException("No se puede cancelar una cita que ya ha empezado.");
        }
        cita.setEstado(EstadoCita.CANCELADA);
        return CitaDto.de(repositorioCita.save(cita));
    }

    @Transactional
    public void cancelarCita(Long citaId, Usuario cliente) {
        Cita cita = buscarCita(citaId);

        // 1. Solo la dueña: a cualquier otra se le responde como si la cita no existiera (no revela qué ids existen)
        if (!cita.getCliente().getId().equals(cliente.getId())) {
            throw new ResourceNotFoundException("Cita no encontrada con id: " + citaId);
        }

        if (cita.getEstado() == EstadoCita.CANCELADA) {
            throw new ReglaDeNegocioException("La cita ya está cancelada.");
        }
        if (cita.getCobro() != null) {
            throw new ReglaDeNegocioException("La cita ya está cobrada.");
        }

        LocalDateTime ahora = LocalDateTime.now(clock);
        if (cita.getFechaHoraInicio().isBefore(ahora)) {
            throw new ReglaDeNegocioException("No se puede cancelar una cita que ya ha pasado.");
        }

        // 2. Verificar la regla de las 12 horas
        LocalDateTime limiteCancelacion = cita.getFechaHoraInicio().minusHours(12);
        if (ahora.isAfter(limiteCancelacion)) {
            throw new ReglaDeNegocioException("No se puede cancelar la cita con menos de 12 horas de antelación.");
        }

        // 3. Cambiar el estado y guardar
        cita.setEstado(EstadoCita.CANCELADA);
        repositorioCita.save(cita);
    }

    /** Cobra la cita y la da por completada. Puede cobrarse antes de que empiece, pero no dos veces. */
    @Transactional
    public CitaDto cobrar(Long citaId, CobrarCitaDto datos) {
        Cita cita = buscarCita(citaId);
        if (cita.getEstado() == EstadoCita.CANCELADA) {
            throw new ReglaDeNegocioException("No se puede cobrar una cita cancelada.");
        }
        if (cita.getEstado() == EstadoCita.NO_PRESENTADA) {
            throw new ReglaDeNegocioException("No se puede cobrar una cita a la que la clienta no vino.");
        }
        if (cita.getCobro() != null) {
            throw new ReglaDeNegocioException("La cita ya está cobrada.");
        }
        cita.setCobro(new Cobro(datos.getImporte(), datos.getMetodoPago(), LocalDateTime.now(clock)));
        cita.setEstado(EstadoCita.COMPLETADA);
        return CitaDto.de(repositorioCita.save(cita));
    }

    /** La clienta no vino: solo se marca cuando la cita ya ha empezado, y nunca en una cancelada o cobrada. */
    @Transactional
    public CitaDto marcarNoPresentada(Long citaId) {
        Cita cita = buscarCita(citaId);
        if (cita.getEstado() == EstadoCita.CANCELADA) {
            throw new ReglaDeNegocioException("La cita está cancelada.");
        }
        if (cita.getCobro() != null) {
            throw new ReglaDeNegocioException("La cita ya está cobrada.");
        }
        if (cita.getEstado() == EstadoCita.NO_PRESENTADA) {
            throw new ReglaDeNegocioException("Ya está marcado que la clienta no vino.");
        }
        if (cita.getFechaHoraInicio().isAfter(LocalDateTime.now(clock))) {
            throw new ReglaDeNegocioException(
                    "Solo se puede marcar que la clienta no vino cuando la cita ya ha empezado.");
        }
        cita.setEstado(EstadoCita.NO_PRESENTADA);
        return CitaDto.de(repositorioCita.save(cita));
    }

    /** Deshace un cobro equivocado: la cita vuelve a quedar confirmada y sin cobrar. */
    @Transactional
    public CitaDto anularCobro(Long citaId) {
        Cita cita = buscarCita(citaId);
        if (cita.getCobro() == null) {
            throw new ReglaDeNegocioException("La cita no está cobrada.");
        }
        cita.setCobro(null);
        cita.setEstado(EstadoCita.CONFIRMADA);
        return CitaDto.de(repositorioCita.save(cita));
    }

    /**
     * Deshace un «No vino» marcado por error: la cita vuelve a quedar confirmada, si nadie ha ocupado su hueco
     * mientras tanto (una cita «No vino» lo deja libre).
     * Bloquea a la trabajadora, como una reserva: así una reserva en ese hueco y deshacer «No vino» van de uno en
     * uno. READ COMMITTED: la cita se lee antes de saber qué trabajadora bloquear, y con REPEATABLE READ esa primera
     * lectura fijaría la foto de los datos y no se vería la cita que una reserva acaba de guardar mientras se
     * esperaba; el solape se comprueba después del bloqueo con lo último confirmado.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CitaDto deshacerNoPresentada(Long citaId) {
        Cita cita = buscarCita(citaId);
        if (cita.getEstado() != EstadoCita.NO_PRESENTADA) {
            throw new ReglaDeNegocioException("No está marcado que la clienta no vino.");
        }
        Trabajador trabajadora = bloquearTrabajadora(cita.getTrabajador().getId());
        if (agendaDe(trabajadora, cita.getFechaHoraInicio(), cita.getFechaHoraFin(), citaId)
                .solapaConUnaCita(cita.getFechaHoraInicio(), cita.getFechaHoraFin())) {
            throw new ReglaDeNegocioException("No se puede deshacer: otra cita ocupa ya ese horario.");
        }
        cita.setEstado(EstadoCita.CONFIRMADA);
        return CitaDto.de(repositorioCita.save(cita));
    }

    private Cita buscarCita(Long citaId) {
        return repositorioCita.findById(citaId)
                .orElseThrow(() -> new ResourceNotFoundException("Cita no encontrada con id: " + citaId));
    }

    public List<CitaDto> getMisCitas(Usuario cliente) {
        List<Cita> citas = repositorioCita.findByClienteIdOrderByFechaHoraInicioDesc(cliente.getId());
        return citas.stream()
                .map(CitaDto::de)
                .collect(Collectors.toList());
    }

    public List<CitaDto> getAllCitas() {
        List<Cita> citas = repositorioCita.findAllByOrderByFechaHoraInicioDesc();
        return citas.stream()
                .map(CitaDto::de)
                .collect(Collectors.toList());
    }

    public List<String> getHorariosDisponibles(Long trabajadorId, Long servicioId, LocalDate fecha) {
        return horasLibres(trabajadorId, servicioId, fecha, null);
    }

    /** Las horas libres para mover una cita: como las de la reserva, pero la cita no se solapa consigo misma. */
    public List<String> getHorasParaMover(Long citaId, Long trabajadorId, Long servicioId, LocalDate fecha) {
        buscarCita(citaId);
        return horasLibres(trabajadorId, servicioId, fecha, citaId);
    }

    private List<String> horasLibres(Long trabajadorId, Long servicioId, LocalDate fecha, Long citaQueSeMueve) {
        validarAnio(fecha.getYear());
        Trabajador trabajador = repositorioTrabajador.findById(trabajadorId)
                .orElseThrow(() -> new ResourceNotFoundException("Trabajador no encontrado con id: " + trabajadorId));
        ServicioLocal servicio = repositorioServicios.findById(servicioId)
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con id: " + servicioId));
        LocalDateTime inicioDelDia = fecha.atStartOfDay();
        LocalDateTime finDelDia = fecha.plusDays(1).atStartOfDay();
        AgendaDelDia agenda = new AgendaDelDia(fecha, trabajador.isActivo(),
                turnoRepository.findByTrabajadorIdAndFechaOrderByHoraInicioAsc(trabajadorId, fecha),
                citasQueOcupan(trabajadorId, inicioDelDia, finDelDia).stream()
                        .filter(cita -> !cita.getId().equals(citaQueSeMueve))
                        .toList(),
                bloqueos(trabajadorId, inicioDelDia, finDelDia), LocalDateTime.now(clock));
        return agenda.huecos(servicio.getDuracionEnMinutos()).stream()
                .map(hora -> hora.format(DateTimeFormatter.ofPattern("HH:mm")))
                .collect(Collectors.toList());
    }

    /**
     * Los días de la rejilla del calendario (42 días desde el lunes de la semana del día 1) sin ningún hueco para
     * el servicio: los pasados y los que no tienen hueco libre. Carga todo el rango de una vez (4 consultas) y
     * comprueba cada día con su {@link AgendaDelDia}.
     */
    public List<LocalDate> getDiasNoDisponibles(Long trabajadorId, Long servicioId, int anio, int mes) {
        if (mes < 1 || mes > 12) {
            throw new PeticionNoValidaException("El mes debe estar entre 1 y 12.");
        }
        validarAnio(anio);
        Trabajador trabajador = repositorioTrabajador.findById(trabajadorId)
                .orElseThrow(() -> new ResourceNotFoundException("Trabajador no encontrado con id: " + trabajadorId));
        ServicioLocal servicio = repositorioServicios.findById(servicioId)
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con id: " + servicioId));
        LocalDate primerDia = LocalDate.of(anio, mes, 1).with(DayOfWeek.MONDAY);
        LocalDate finDeLaRejilla = primerDia.plusDays(DIAS_DE_LA_REJILLA); // exclusivo
        LocalDate hoy = LocalDate.now(clock);
        LocalDate primerDiaPorMirar = primerDia.isBefore(hoy) ? hoy : primerDia;
        if (!primerDiaPorMirar.isBefore(finDeLaRejilla)) {
            // Toda la rejilla ya ha pasado: no hace falta consultar turnos, citas ni bloqueos.
            return primerDia.datesUntil(finDeLaRejilla).toList();
        }
        List<LocalDate> diasNoDisponibles = new ArrayList<>(primerDia.datesUntil(primerDiaPorMirar).toList());

        LocalDateTime desde = primerDiaPorMirar.atStartOfDay();
        LocalDateTime hasta = finDeLaRejilla.atStartOfDay();
        Map<LocalDate, List<Turno>> turnosPorDia = turnoRepository
                .findByTrabajadorIdAndFechaBetweenOrderByFechaAscHoraInicioAsc(trabajadorId, primerDiaPorMirar,
                        finDeLaRejilla.minusDays(1))
                .stream()
                .collect(Collectors.groupingBy(Turno::getFecha));
        List<Cita> citas = citasQueOcupan(trabajadorId, desde, hasta);
        List<PeriodoNoDisponible> bloqueos = bloqueos(trabajadorId, desde, hasta);
        LocalDateTime ahora = LocalDateTime.now(clock);

        for (LocalDate dia = primerDiaPorMirar; dia.isBefore(finDeLaRejilla); dia = dia.plusDays(1)) {
            AgendaDelDia agenda = new AgendaDelDia(dia, trabajador.isActivo(),
                    turnosPorDia.getOrDefault(dia, List.of()), citas, bloqueos, ahora);
            if (agenda.huecos(servicio.getDuracionEnMinutos()).isEmpty()) {
                diasNoDisponibles.add(dia);
            }
        }
        return diasNoDisponibles;
    }

    public List<CitasPorDiaDto> getCitasUltimaSemana() {
        LocalDate hoy = LocalDate.now(clock);
        LocalDateTime fechaInicio = hoy.minusDays(6).atStartOfDay();

        List<Map<String, Object>> resultadosDb = repositorioCita.countCitasFromDate(fechaInicio);

        Map<LocalDate, Long> conteoPorFecha = resultadosDb.stream()
                .collect(Collectors.toMap(
                        r -> ((java.sql.Date) r.get("fecha")).toLocalDate(),
                        r -> (Long) r.get("cantidad")));

        return IntStream.range(0, 7)
                .mapToObj(i -> hoy.minusDays(i))
                .map(fecha -> {
                    String diaSemana = fecha.getDayOfWeek().getDisplayName(TextStyle.SHORT, new Locale("es", "ES"));
                    long cantidad = conteoPorFecha.getOrDefault(fecha, 0L);
                    return new CitasPorDiaDto(diaSemana, cantidad);
                })
                .collect(Collectors.collectingAndThen(
                        Collectors.toList(),
                        list -> {
                            java.util.Collections.reverse(list);
                            return list;
                        }));
    }

}