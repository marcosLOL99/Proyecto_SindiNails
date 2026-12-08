package com.SindiNails.backend.config;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

/**
 * Los datos de ejemplo de desarrollo local (app.datos-de-ejemplo=true): se puede entrar con las cuentas de ejemplo,
 * el catálogo está completo, se puede reservar en los próximos días y volver a cargarlos no duplica nada.
 *
 * Contexto propio (la propiedad lo distingue), así que tiene su propio MySQL y no mezcla estos datos con los de
 * otros tests.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "app.datos-de-ejemplo=true")
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class DatosDeEjemploTest {

    private static final String PASSWORD = "sindinails";

    @Autowired TestRestTemplate http;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired DataSource dataSource;

    /** Los mismos patrones que Spring Boot pasa a Flyway (por defecto, "*:future"). */
    @Value("${spring.flyway.ignore-migration-patterns:*:future}") String[] patronesIgnorados;

    @Test
    void la_administradora_de_ejemplo_inicia_sesion_y_entra_en_el_panel() throws Exception {
        String token = login("admin@sindinails.local");

        var clientas = get("/api/admin/clientes", token);

        assertThat(clientas.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(campo(clientas, "nombre")).containsExactlyInAnyOrder("Laura", "Marta", "Rocío");
    }

    /** Lo nuevo del panel (Fase 8): una clienta sin cuenta con notas, una cita cobrada y una a la que no vinieron. */
    @Test
    void hay_una_clienta_sin_cuenta_una_cita_cobrada_y_otra_a_la_que_no_vinieron() throws Exception {
        String token = login("admin@sindinails.local");

        JsonNode rocio = StreamSupport.stream(json.readTree(get("/api/admin/clientes", token).getBody()).spliterator(), false)
                .filter(n -> n.path("nombre").asText().equals("Rocío")).findFirst().orElseThrow();
        assertThat(rocio.path("tieneCuenta").asBoolean()).isFalse();
        assertThat(rocio.path("notas").asText()).contains("látex");

        var citas = get("/api/admin/citas", token);
        assertThat(campo(citas, "estado")).contains("NO_PRESENTADA");
        assertThat(StreamSupport.stream(json.readTree(citas.getBody()).spliterator(), false))
                .anyMatch(c -> c.path("cobro").path("metodoPago").asText().equals("EFECTIVO"));
    }

    @Test
    void una_clienta_de_ejemplo_inicia_sesion_y_ve_sus_citas() throws Exception {
        var misCitas = get("/api/citas/mis-citas", login("laura@sindinails.local"));

        assertThat(misCitas.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(campo(misCitas, "estado")).containsExactlyInAnyOrder("CONFIRMADA", "COMPLETADA", "CANCELADA");
    }

    @Test
    void el_catalogo_tiene_los_servicios_del_salon_en_sus_seis_tipos() throws Exception {
        assertThat(campo(get("/api/servicios", null), "nombre")).hasSize(43).contains("Esmaltado semipermanente");
        assertThat(campo(get("/api/tiposervicios", null), "nombre"))
                .containsExactly("Manicura", "Pedicura", "Tratamiento Facial", "Depilación", "Pestañas", "Cejas");
    }

    /** Sindi (id 1) con un semipermanente (id 2): algún día de la semana que viene, sin contar el domingo, tiene huecos. */
    @Test
    void se_puede_reservar_en_los_proximos_dias_con_las_trabajadoras_activas() throws Exception {
        assertThat(campo(get("/api/trabajadores", null), "nombre")).containsExactlyInAnyOrder("Sindi", "Ana");

        List<LocalDate> conHuecos = IntStream.rangeClosed(1, 6).mapToObj(LocalDate.now()::plusDays)
                .filter(dia -> dia.getDayOfWeek() != DayOfWeek.SUNDAY)
                .filter(dia -> {
                    try {
                        return json.readTree(get("/api/citas/disponibilidad?trabajadorId=1&servicioId=2&fecha=" + dia,
                                null).getBody()).size() > 0;
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                })
                .toList();
        assertThat(conHuecos).isNotEmpty();
    }

    @Test
    void volver_a_cargar_los_datos_no_duplica_nada() throws Exception {
        List<Long> antes = cuentas();

        try (Connection conexion = dataSource.getConnection()) {
            ScriptUtils.executeSqlScript(conexion, new ClassPathResource("db/datos-ejemplo/R__datos_de_ejemplo.sql"));
        }

        assertThat(cuentas()).isEqualTo(antes);
    }

    /** Esta base de datos ya tiene aplicada R__datos_de_ejemplo; ahora se arranca sin la propiedad. */
    @Test
    void desactivar_los_datos_de_ejemplo_en_una_base_de_datos_que_ya_los_tiene_no_impide_arrancar() {
        Flyway sinDatosDeEjemplo = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .ignoreMigrationPatterns(patronesIgnorados)
                .load();

        assertThatCode(sinDatosDeEjemplo::migrate).doesNotThrowAnyException();
    }

    // ---------------------------------------------------------------- utilidades

    /** Filas de cada tabla con datos de ejemplo. */
    private List<Long> cuentas() {
        return List.of("tipo_servicio", "servicio_local", "usuarios", "trabajadores", "turnos",
                        "periodos_no_disponibles", "citas", "trabajador_servicio", "horario_habitual").stream()
                .map(tabla -> jdbc.queryForObject("SELECT COUNT(*) FROM " + tabla, Long.class))
                .toList();
    }

    private String login(String email) throws Exception {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        var r = http.exchange("/api/auth/login", HttpMethod.POST, new HttpEntity<>("""
                {"email":"%s","password":"%s"}
                """.formatted(email, PASSWORD), h), String.class);
        assertThat(r.getStatusCode()).as("login de " + email).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody()).path("token").asText();
    }

    private ResponseEntity<String> get(String url, String token) {
        HttpHeaders h = new HttpHeaders();
        if (token != null) h.setBearerAuth(token);
        return http.exchange(url, HttpMethod.GET, new HttpEntity<>(null, h), String.class);
    }

    private List<String> campo(ResponseEntity<String> r, String nombre) throws Exception {
        JsonNode lista = json.readTree(r.getBody());
        return StreamSupport.stream(lista.spliterator(), false).map(n -> n.path(nombre).asText()).toList();
    }
}
