package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
import com.SindiNails.backend.support.DatosDePrueba;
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

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Deshacer los errores del salón (Fase 8): anular un cobro (DELETE /api/admin/citas/{id}/cobro) y deshacer
 * «No vino» (DELETE /api/admin/citas/{id}/no-presentada). La cita vuelve a quedar confirmada y sin cobrar.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class DeshacerCobroYNoVinoApiTest {

    private static final LocalDateTime AYER = LocalDateTime.now().minusDays(1).withHour(10).withMinute(0).withSecond(0).withNano(0);

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired RepositorioCita citas;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario ana;

    @BeforeEach
    void unaAdministradoraYUnaClienta() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password(passwordEncoder.encode("secreta1")).role(Role.ADMIN).build());
        ana = datos.clienta("Ana");
    }

    // ---------------------------------------------------------------- anular el cobro

    @Test
    void anular_el_cobro_deja_la_cita_confirmada_y_sin_cobrar() throws Exception {
        Cita cita = cita(EstadoCita.CONFIRMADA);
        comoAdmin(HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro", """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + cita.getId() + "/cobro", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("estado").asText()).isEqualTo("CONFIRMADA");
        assertThat(json.readTree(r.getBody()).path("cobro").isNull()).isTrue();
        Cita guardada = citas.findById(cita.getId()).orElseThrow();
        assertThat(guardada.getEstado()).isEqualTo(EstadoCita.CONFIRMADA);
        assertThat(guardada.getCobro()).isNull();
    }

    /** Así se corrige un cobro con el importe o el método equivocado. */
    @Test
    void tras_anularlo_se_puede_volver_a_cobrar() throws Exception {
        Cita cita = cita(EstadoCita.CONFIRMADA);
        comoAdmin(HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro", """
                {"importe":20,"metodoPago":"TARJETA"}
                """);
        comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + cita.getId() + "/cobro", null);

        var r = comoAdmin(HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro", """
                {"importe":18,"metodoPago":"EFECTIVO"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(citas.findById(cita.getId()).orElseThrow().getCobro().getImporte()).isEqualByComparingTo("18");
    }

    @Test
    void no_se_anula_el_cobro_de_una_cita_sin_cobrar() throws Exception {
        Cita cita = cita(EstadoCita.COMPLETADA); // completada antes de la Fase 8, sin cobro

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + cita.getId() + "/cobro", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita no está cobrada.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.COMPLETADA);
    }

    @Test
    void anular_el_cobro_de_una_cita_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/99999999/cobro", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Cita no encontrada con id: 99999999");
    }

    // ---------------------------------------------------------------- deshacer «No vino»

    @Test
    void deshacer_no_vino_deja_la_cita_confirmada() throws Exception {
        Cita cita = cita(EstadoCita.NO_PRESENTADA);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + cita.getId() + "/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("estado").asText()).isEqualTo("CONFIRMADA");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.CONFIRMADA);
    }

    /** Fase 9: una cita «No vino» deja libre su hueco; si otra lo ha ocupado, no se puede deshacer. */
    @Test
    void no_se_deshace_no_vino_si_otra_cita_ocupa_ya_su_hueco() throws Exception {
        Trabajador sindi = datos.trabajadora("Sindi");
        ServicioLocal servicio = datos.servicio("Semipermanente", 60);
        Cita noVino = datos.cita(ana, sindi, servicio, AYER, EstadoCita.NO_PRESENTADA);
        datos.cita(datos.clienta("Marta"), sindi, servicio, AYER.plusMinutes(30), EstadoCita.COMPLETADA);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + noVino.getId() + "/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No se puede deshacer: otra cita ocupa ya ese horario.");
        assertThat(citas.findById(noVino.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.NO_PRESENTADA);
    }

    @Test
    void la_cita_de_otra_trabajadora_a_la_misma_hora_no_impide_deshacer_no_vino() throws Exception {
        ServicioLocal servicio = datos.servicio("Semipermanente", 60);
        Cita noVino = datos.cita(ana, datos.trabajadora("Sindi"), servicio, AYER, EstadoCita.NO_PRESENTADA);
        datos.cita(datos.clienta("Marta"), datos.trabajadora("Luz"), servicio, AYER, EstadoCita.COMPLETADA);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + noVino.getId() + "/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(citas.findById(noVino.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.CONFIRMADA);
    }

    @Test
    void no_se_deshace_no_vino_en_una_cita_que_no_lo_esta() throws Exception {
        Cita cita = cita(EstadoCita.CANCELADA);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/" + cita.getId() + "/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No está marcado que la clienta no vino.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.CANCELADA);
    }

    @Test
    void deshacer_no_vino_en_una_cita_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/citas/99999999/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void una_clienta_no_puede_deshacer_nada() {
        Cita cita = cita(EstadoCita.NO_PRESENTADA);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(ana));

        var r = http.exchange("/api/admin/citas/" + cita.getId() + "/no-presentada", HttpMethod.DELETE,
                new HttpEntity<>(null, h), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.NO_PRESENTADA);
    }

    // ---------------------------------------------------------------- utilidades

    private Cita cita(EstadoCita estado) {
        return datos.cita(ana, datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 60), AYER, estado);
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
