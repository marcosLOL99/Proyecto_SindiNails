package com.SindiNails.backend.config;

import com.SindiNails.backend.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Sin app.datos-de-ejemplo=true (lo normal, y lo que fija el perfil de los tests) Flyway solo aplica el esquema:
 * ni la migración de los datos de ejemplo ni sus cuentas.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class DatosDeEjemploDesactivadosTest {

    @Autowired JdbcTemplate jdbc;

    @Test
    void sin_la_propiedad_no_se_cargan_los_datos_de_ejemplo() {
        assertThat(jdbc.queryForList("SELECT script FROM flyway_schema_history", String.class))
                .contains("V1__esquema_inicial.sql")
                .doesNotContain("R__datos_de_ejemplo.sql");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM usuarios WHERE email = 'admin@sindinails.local'",
                Long.class)).isZero();
    }
}
