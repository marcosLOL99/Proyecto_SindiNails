package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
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
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * El salón cancela una cita (PATCH /api/admin/citas/{id}/cancelar): queda en el historial como cancelada,
 * sin la regla de las 12 horas de las clientas. Borrarla (DELETE) se queda para los errores.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class CancelarDesdeElSalonApiTest {

    private static final LocalDateTime DENTRO_DE_DOS_HORAS = LocalDateTime.now().plusHours(2).truncatedTo(ChronoUnit.MINUTES);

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

    /** A la clienta no se le deja con menos de 12 horas; al salón sí (la clienta ha llamado). */
    @Test
    void el_salon_cancela_una_cita_aunque_falten_menos_de_12_horas() throws Exception {
        Cita cita = cita(DENTRO_DE_DOS_HORAS, EstadoCita.CONFIRMADA);

        var r = cancelar(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("estado").asText()).isEqualTo("CANCELADA");
        assertThat(estado(cita)).isEqualTo(EstadoCita.CANCELADA);
    }

    @Test
    void no_se_cancela_una_cita_que_ya_ha_empezado() throws Exception {
        Cita cita = cita(LocalDateTime.now().minusMinutes(10).truncatedTo(ChronoUnit.MINUTES), EstadoCita.CONFIRMADA);

        var r = cancelar(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No se puede cancelar una cita que ya ha empezado.");
        assertThat(estado(cita)).isEqualTo(EstadoCita.CONFIRMADA);
    }

    @Test
    void no_se_cancela_dos_veces() throws Exception {
        var r = cancelar(cita(DENTRO_DE_DOS_HORAS, EstadoCita.CANCELADA));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cancelada.");
    }

    @Test
    void no_se_cancela_una_cita_cobrada() throws Exception {
        Cita cita = cita(DENTRO_DE_DOS_HORAS, EstadoCita.CONFIRMADA);
        comoAdmin(HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro", """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        var r = cancelar(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cobrada.");
        assertThat(estado(cita)).isEqualTo(EstadoCita.COMPLETADA);
    }

    @Test
    void cancelar_una_cita_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.PATCH, "/api/admin/citas/99999999/cancelar", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Cita no encontrada con id: 99999999");
    }

    @Test
    void una_clienta_no_usa_la_cancelacion_del_salon() {
        Cita cita = cita(DENTRO_DE_DOS_HORAS, EstadoCita.CONFIRMADA);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(ana));

        var r = http.exchange("/api/admin/citas/" + cita.getId() + "/cancelar", HttpMethod.PATCH,
                new HttpEntity<>(null, h), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(estado(cita)).isEqualTo(EstadoCita.CONFIRMADA);
    }

    // ---------------------------------------------------------------- utilidades

    private Cita cita(LocalDateTime inicio, EstadoCita estado) {
        return datos.cita(ana, datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 60), inicio, estado);
    }

    private EstadoCita estado(Cita cita) {
        return citas.findById(cita.getId()).orElseThrow().getEstado();
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
    }

    private ResponseEntity<String> cancelar(Cita cita) {
        return comoAdmin(HttpMethod.PATCH, "/api/admin/citas/" + cita.getId() + "/cancelar", null);
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
