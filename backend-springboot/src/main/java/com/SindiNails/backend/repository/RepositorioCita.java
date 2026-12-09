package com.SindiNails.backend.repository;

import com.SindiNails.backend.model.Cita;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface RepositorioCita extends JpaRepository<Cita, Long> {
    /** Las citas de la trabajadora que ocupan su hueco en ese periodo: ni las canceladas ni las «No vino» (Fase 9). */
    @Query("SELECT c FROM Cita c WHERE c.trabajador.id = :trabajadorId AND c.estado NOT IN ('CANCELADA', 'NO_PRESENTADA') AND c.fechaHoraInicio < :fechaHoraFin AND c.fechaHoraFin > :fechaHoraInicio")
    List<Cita> findCitasSolapadas(@Param("trabajadorId") Long trabajadorId, @Param("fechaHoraInicio") LocalDateTime fechaHoraInicio, @Param("fechaHoraFin") LocalDateTime fechaHoraFin);

    @Query("SELECT c FROM Cita c WHERE c.estado != 'CANCELADA' AND c.fechaHoraInicio < :fechaHoraFin AND c.fechaHoraFin > :fechaHoraInicio")
    List<Cita> findCitasSolapadasDeTodas(@Param("fechaHoraInicio") LocalDateTime fechaHoraInicio, @Param("fechaHoraFin") LocalDateTime fechaHoraFin);

    List<Cita> findByClienteIdOrderByFechaHoraInicioDesc(Long clienteId);

    /** La última visita (el comienzo de la última cita completada y ya empezada) de cada clienta que ha venido: [id, fecha]. */
    @Query("SELECT c.cliente.id, MAX(c.fechaHoraInicio) FROM Cita c WHERE c.estado = 'COMPLETADA' "
            + "AND c.fechaHoraInicio <= :ahora GROUP BY c.cliente.id")
    List<Object[]> findUltimasVisitas(@Param("ahora") LocalDateTime ahora);

    /** Las citas cobradas entre esas dos horas (por la hora del cobro), en el orden en que se cobraron. */
    @Query("SELECT c FROM Cita c WHERE c.cobro.fechaHora >= :desde AND c.cobro.fechaHora < :hasta ORDER BY c.cobro.fechaHora")
    List<Cita> findCobradasEntre(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /**
     * Las citas sin cobrar, sin cancelar y sin «No vino» que empiezan desde {@code desde} (incluida) hasta
     * {@code fin} (sin incluir) y no después de {@code ahora}, por hora.
     */
    @Query("SELECT c FROM Cita c WHERE c.fechaHoraInicio >= :desde AND c.fechaHoraInicio < :fin "
            + "AND c.fechaHoraInicio <= :ahora "
            + "AND c.cobro.importe IS NULL AND c.estado IN ('PENDIENTE', 'CONFIRMADA') ORDER BY c.fechaHoraInicio")
    List<Cita> findPorCobrar(@Param("desde") LocalDateTime desde, @Param("fin") LocalDateTime fin,
                             @Param("ahora") LocalDateTime ahora);

    /** Las citas que empiezan desde {@code desde} (incluida) hasta {@code hasta} (sin incluir), con cualquier estado. */
    @Query("SELECT c FROM Cita c JOIN FETCH c.servicio JOIN FETCH c.trabajador "
            + "WHERE c.fechaHoraInicio >= :desde AND c.fechaHoraInicio < :hasta")
    List<Cita> findQueEmpiezanEntre(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** La primera visita (cita completada y ya empezada) de cada una de esas clientas: [id, fecha]. */
    @Query("SELECT c.cliente.id, MIN(c.fechaHoraInicio) FROM Cita c WHERE c.estado = 'COMPLETADA' "
            + "AND c.fechaHoraInicio <= :ahora AND c.cliente.id IN :clientas GROUP BY c.cliente.id")
    List<Object[]> findPrimerasVisitas(@Param("clientas") Collection<Long> clientas, @Param("ahora") LocalDateTime ahora);

    boolean existsByClienteId(Long clienteId);

    List<Cita> findAllByOrderByFechaHoraInicioDesc();

    @Query("SELECT new map(function('DATE', c.fechaHoraInicio) as fecha, count(c.id) as cantidad) " +
           "FROM Cita c " +
           "WHERE c.fechaHoraInicio >= :fechaInicio AND c.estado != 'CANCELADA' " +
           "GROUP BY function('DATE', c.fechaHoraInicio)")
    List<java.util.Map<String, Object>> countCitasFromDate(@Param("fechaInicio") LocalDateTime fechaInicio);
}
