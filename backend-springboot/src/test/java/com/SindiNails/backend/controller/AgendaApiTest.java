package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
import com.SindiNails.backend.support.DatosDePrueba;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * La agenda del panel (Fase 8): GET /api/admin/agenda?desde=…&hasta=… devuelve en una sola respuesta
 * lo que hace falta para pintar unos días: trabajadoras, turnos, ausencias, cierres del salón y citas.
 *
 * La base de datos es compartida entre clases: cada test usa sus propias trabajadoras y días de 2033, y busca
 * lo suyo dentro de la respuesta.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class AgendaApiTest {

    private static final LocalDate LUNES = LocalDate.of(2033, 3, 7);
    private static final LocalDate MARTES = LUNES.plusDays(1);

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario laura;
    private Trabajador sindi;
    private ServicioLocal servicio;

    @BeforeEach
    void datosBase() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password(passwordEncoder.encode("secreta1")).role(Role.ADMIN).build());
        laura = datos.clienta("Laura");
        sindi = datos.trabajadora("Sindi");
        servicio = datos.servicio("Semipermanente", 45);
    }

    @Test
    void trae_los_turnos_las_ausencias_y_las_citas_sin_cancelar_de_los_dias_pedidos() throws Exception {
        datos.turno(sindi, LUNES, "10:00", "14:00");
        datos.turno(sindi, MARTES, "16:00", "20:00");
        datos.turno(sindi, MARTES.plusDays(1), "10:00", "14:00"); // fuera del rango
        datos.ausencia(sindi, LUNES.atTime(12, 0), LUNES.atTime(13, 0));
        datos.cita(laura, sindi, servicio, LUNES.atTime(10, 0), EstadoCita.CONFIRMADA);
        datos.cita(laura, sindi, servicio, LUNES.atTime(11, 0), EstadoCita.NO_PRESENTADA);
        datos.cita(laura, sindi, servicio, MARTES.atTime(16, 0), EstadoCita.CANCELADA);
        datos.cita(laura, sindi, servicio, MARTES.plusDays(1).atTime(10, 0), EstadoCita.CONFIRMADA); // fuera

        JsonNode agenda = agenda(LUNES, MARTES);

        assertThat(deSindi(agenda.path("turnos"), "trabajadorId"))
                .extracting(t -> t.path("fecha").asText() + " " + t.path("horaInicio").asText() + "-" + t.path("horaFin").asText())
                .containsExactly("2033-03-07 10:00:00-14:00:00", "2033-03-08 16:00:00-20:00:00");
        assertThat(deSindi(agenda.path("ausencias"), "trabajadorId"))
                .extracting(a -> a.path("fechaHoraInicio").asText() + " " + a.path("motivo").asText())
                .containsExactly("2033-03-07T12:00:00 Ausencia");
        List<JsonNode> citas = StreamSupport.stream(agenda.path("citas").spliterator(), false)
                .filter(c -> c.path("trabajador").path("id").asLong() == sindi.getId()).toList();
        assertThat(citas).extracting(c -> c.path("fechaHoraInicio").asText() + " " + c.path("estado").asText())
                .containsExactly("2033-03-07T10:00:00 CONFIRMADA", "2033-03-07T11:00:00 NO_PRESENTADA");
    }

    /** Para poder llamarla desde la agenda. */
    @Test
    void cada_cita_lleva_el_telefono_de_la_clienta() throws Exception {
        datos.cita(laura, sindi, servicio, LUNES.atTime(10, 0), EstadoCita.CONFIRMADA);

        JsonNode cita = StreamSupport.stream(agenda(LUNES, LUNES).path("citas").spliterator(), false)
                .filter(c -> c.path("trabajador").path("id").asLong() == sindi.getId()).findFirst().orElseThrow();

        assertThat(cita.path("cliente").path("telefono").asText()).isEqualTo("600000000");
        assertThat(cita.path("cliente").path("nombre").asText()).isEqualTo("Laura");
    }

    @Test
    void trae_los_cierres_del_salon_que_tocan_los_dias_pedidos() throws Exception {
        datos.bloqueoGlobal(MARTES.atTime(18, 0), MARTES.plusDays(2).atTime(10, 0)); // empieza dentro, acaba fuera

        JsonNode cierres = agenda(LUNES, MARTES).path("cierres");

        assertThat(StreamSupport.stream(cierres.spliterator(), false))
                .anyMatch(c -> c.path("fechaHoraInicio").asText().equals("2033-03-08T18:00:00")
                        && c.path("motivo").asText().equals("Cerrado"));
    }

    /** Una cita que empieza el día anterior y acaba en el pedido (cerca de medianoche) también ocupa ese día. */
    @Test
    void trae_las_citas_que_empiezan_antes_pero_acaban_dentro_de_los_dias_pedidos() throws Exception {
        datos.cita(laura, sindi, servicio, LUNES.minusDays(1).atTime(23, 30), EstadoCita.CONFIRMADA);

        JsonNode citas = agenda(LUNES, LUNES).path("citas");

        assertThat(StreamSupport.stream(citas.spliterator(), false))
                .anyMatch(c -> c.path("trabajador").path("id").asLong() == sindi.getId());
    }

    @Test
    void trae_las_trabajadoras_activas_y_las_inactivas_solo_si_tienen_citas_esos_dias() throws Exception {
        Trabajador lucia = datos.trabajadoraInactiva("Lucía");
        Trabajador eva = datos.trabajadoraInactiva("Eva");
        datos.cita(laura, lucia, servicio, LUNES.atTime(10, 0), EstadoCita.CONFIRMADA);

        JsonNode trabajadoras = agenda(LUNES, MARTES).path("trabajadoras");

        List<Long> ids = StreamSupport.stream(trabajadoras.spliterator(), false).map(t -> t.path("id").asLong()).toList();
        assertThat(ids).contains(sindi.getId(), lucia.getId()).doesNotContain(eva.getId());
        assertThat(StreamSupport.stream(trabajadoras.spliterator(), false)
                .filter(t -> t.path("id").asLong() == lucia.getId()).findFirst().orElseThrow()
                .path("activo").asBoolean()).isFalse();
    }

    @Test
    void la_fecha_final_no_puede_ser_anterior_a_la_inicial() throws Exception {
        var r = get("/api/admin/agenda?desde=2033-03-08&hasta=2033-03-07", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La fecha final no puede ser anterior a la inicial.");
    }

    @Test
    void la_agenda_abarca_como_mucho_31_dias() throws Exception {
        assertThat(get("/api/admin/agenda?desde=2033-03-01&hasta=2033-03-31", admin).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        var r = get("/api/admin/agenda?desde=2033-03-01&hasta=2033-04-01", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La agenda abarca como mucho 31 días.");
    }

    /** Como los huecos: la consulta llega al comienzo del día siguiente, y MySQL no admite el año 10000. */
    @Test
    void el_año_va_del_1_al_9998() throws Exception {
        var r = get("/api/admin/agenda?desde=9999-12-30&hasta=9999-12-31", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El año debe estar entre 1 y 9998.");
    }

    @Test
    void los_años_1_y_9998_valen() {
        assertThat(get("/api/admin/agenda?desde=0001-01-01&hasta=0001-01-02", admin).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get("/api/admin/agenda?desde=9998-12-30&hasta=9998-12-31", admin).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get("/api/admin/agenda?desde=0000-12-31&hasta=0001-01-01", admin).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void sin_fechas_responde_400() throws Exception {
        var r = get("/api/admin/agenda?desde=2033-03-01", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("Falta el parámetro hasta.");
    }

    @Test
    void una_clienta_no_ve_la_agenda() {
        assertThat(get("/api/admin/agenda?desde=2033-03-07&hasta=2033-03-07", laura).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private JsonNode agenda(LocalDate desde, LocalDate hasta) throws Exception {
        var r = get("/api/admin/agenda?desde=" + desde + "&hasta=" + hasta, admin);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody());
    }

    private List<JsonNode> deSindi(JsonNode lista, String campo) {
        return StreamSupport.stream(lista.spliterator(), false)
                .filter(n -> n.path(campo).asLong() == sindi.getId()).toList();
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
    }

    private ResponseEntity<String> get(String url, Usuario quien) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange(url, HttpMethod.GET, new HttpEntity<>(null, h), String.class);
    }
}
