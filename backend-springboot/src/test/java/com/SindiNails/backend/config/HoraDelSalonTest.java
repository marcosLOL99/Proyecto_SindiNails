package com.SindiNails.backend.config;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.support.DatosDePrueba;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.TimeZone;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * La hora del salón se guarda y se lee tal cual: la conexión con MySQL no convierte zonas horarias.
 *
 * Con una conexión en UTC (como estaba la URL de application.properties) y la JVM en Madrid (como el backend en
 * local), el conector movía las citas una hora: lo que guardaba la app volvía igual, pero lo que entraba por SQL
 * (los datos de ejemplo) se veía una hora más tarde. Peligro 13 del CLAUDE.md, resuelto en la Fase 8.
 */
@SpringBootTest(properties = "spring.datasource.hikari.data-source-properties.connectionTimeZone=UTC")
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class HoraDelSalonTest {

    private static final LocalDateTime LAS_DIEZ = LocalDateTime.of(2032, 5, 10, 10, 0);

    @Autowired DatosDePrueba datos;
    @Autowired RepositorioCita citas;
    @Autowired JdbcTemplate jdbc;

    @Test
    void los_tests_corren_en_la_hora_de_madrid() {
        // Si no, este test no probaría nada: con la JVM en UTC no hay nada que convertir.
        assertThat(TimeZone.getDefault().getID()).isEqualTo("Europe/Madrid");
    }

    @Test
    void una_cita_guardada_por_la_app_a_las_10_queda_a_las_10_en_la_base_de_datos() {
        Cita cita = nuevaCita();

        String guardada = jdbc.queryForObject(
                "SELECT DATE_FORMAT(fecha_hora_inicio, '%Y-%m-%d %H:%i') FROM citas WHERE id = ?", String.class,
                cita.getId());

        assertThat(guardada).isEqualTo("2032-05-10 10:00");
    }

    @Test
    void una_cita_escrita_por_sql_a_las_11_se_lee_a_las_11() {
        Cita cita = nuevaCita();
        jdbc.update("UPDATE citas SET fecha_hora_inicio = '2032-05-10 11:00:00' WHERE id = ?", cita.getId());

        LocalDateTime leida = citas.findById(cita.getId()).orElseThrow().getFechaHoraInicio();

        assertThat(leida).isEqualTo(LAS_DIEZ.plusHours(1));
    }

    private Cita nuevaCita() {
        return datos.cita(datos.clienta("Laura"), datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 45),
                LAS_DIEZ, EstadoCita.CONFIRMADA);
    }
}
