package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.MetodoPago;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioCita;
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

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cobrar una cita y marcar que la clienta no se presentó (Fase 8):
 * POST /api/admin/citas/{id}/cobro y PATCH /api/admin/citas/{id}/no-presentada.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class CobrosApiTest {

    private static final LocalDateTime AYER = LocalDateTime.now().minusDays(1).withHour(10).withMinute(0).withSecond(0).withNano(0);
    private static final LocalDateTime DENTRO_DE_UNA_SEMANA = AYER.plusDays(8);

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

    // ---------------------------------------------------------------- cobrar

    @Test
    void cobrar_una_cita_guarda_lo_cobrado_y_la_da_por_completada() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);

        var r = cobrar(cita, """
                {"importe":25.5,"metodoPago":"BIZUM"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode cobrada = json.readTree(r.getBody());
        assertThat(cobrada.path("estado").asText()).isEqualTo("COMPLETADA");
        assertThat(cobrada.path("cobro").path("importe").decimalValue()).isEqualByComparingTo("25.50");
        assertThat(cobrada.path("cobro").path("metodoPago").asText()).isEqualTo("BIZUM");
        assertThat(cobrada.path("cobro").path("fechaHora").isMissingNode()).isFalse();

        Cita guardada = citas.findById(cita.getId()).orElseThrow();
        assertThat(guardada.getEstado()).isEqualTo(EstadoCita.COMPLETADA);
        assertThat(guardada.getCobro().getImporte()).isEqualByComparingTo(new BigDecimal("25.50"));
        assertThat(guardada.getCobro().getMetodoPago()).isEqualTo(MetodoPago.BIZUM);
        assertThat(guardada.getCobro().getFechaHora()).isBetween(LocalDateTime.now().minusMinutes(5),
                LocalDateTime.now().plusMinutes(5));
    }

    /** Puede cobrarse antes de que empiece (la clienta paga al reservar en el salón). */
    @Test
    void se_puede_cobrar_una_cita_pendiente_que_aun_no_ha_empezado() {
        Cita cita = cita(DENTRO_DE_UNA_SEMANA, EstadoCita.PENDIENTE);

        var r = cobrar(cita, """
                {"importe":20,"metodoPago":"EFECTIVO"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(citas.findById(cita.getId()).orElseThrow().getCobro().getMetodoPago())
                .isEqualTo(MetodoPago.EFECTIVO);
    }

    /** Una invitación: se cobra 0. */
    @Test
    void se_puede_cobrar_cero() {
        var r = cobrar(cita(AYER, EstadoCita.CONFIRMADA), """
                {"importe":0,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    /** Las citas completadas de antes de la Fase 8 no tienen cobro: también se pueden cobrar. */
    @Test
    void se_puede_cobrar_una_cita_ya_completada_que_no_tiene_cobro() {
        var r = cobrar(cita(AYER, EstadoCita.COMPLETADA), """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void cobrar_sin_importe_ni_metodo_responde_400_y_no_cobra() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);

        var r = cobrar(cita, "{}");

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El importe es obligatorio. El método de pago es obligatorio.");
        assertThat(sinCobro(cita)).isTrue();
    }

    @Test
    void cobrar_un_importe_negativo_responde_400() throws Exception {
        var r = cobrar(cita(AYER, EstadoCita.CONFIRMADA), """
                {"importe":-1,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El importe no puede ser negativo.");
    }

    @Test
    void cobrar_un_importe_con_mas_de_dos_decimales_responde_400() throws Exception {
        var r = cobrar(cita(AYER, EstadoCita.CONFIRMADA), """
                {"importe":20.555,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El importe no puede tener más de dos decimales.");
    }

    @Test
    void cobrar_con_un_metodo_de_pago_desconocido_responde_400() throws Exception {
        var r = cobrar(cita(AYER, EstadoCita.CONFIRMADA), """
                {"importe":20,"metodoPago":"CHEQUE"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La petición no tiene un formato válido.");
    }

    @Test
    void no_se_cobra_una_cita_cancelada() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CANCELADA);

        var r = cobrar(cita, """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No se puede cobrar una cita cancelada.");
        assertThat(sinCobro(cita)).isTrue();
    }

    @Test
    void no_se_cobra_una_cita_a_la_que_la_clienta_no_vino() throws Exception {
        Cita cita = cita(AYER, EstadoCita.NO_PRESENTADA);

        var r = cobrar(cita, """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No se puede cobrar una cita a la que la clienta no vino.");
        assertThat(sinCobro(cita)).isTrue();
    }

    @Test
    void una_cita_no_se_cobra_dos_veces() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);
        cobrar(cita, """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        var r = cobrar(cita, """
                {"importe":35,"metodoPago":"EFECTIVO"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cobrada.");
        Cita guardada = citas.findById(cita.getId()).orElseThrow();
        assertThat(guardada.getCobro().getImporte()).isEqualByComparingTo("20");
        assertThat(guardada.getCobro().getMetodoPago()).isEqualTo(MetodoPago.TARJETA);
    }

    @Test
    void cobrar_una_cita_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/citas/99999999/cobro", """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Cita no encontrada con id: 99999999");
    }

    @Test
    void una_clienta_no_puede_cobrar_su_cita() {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);

        var r = conToken(jwtService.generateToken(ana), HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro",
                """
                {"importe":0,"metodoPago":"TARJETA"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(sinCobro(cita)).isTrue();
    }

    /** La clienta ve en sus citas lo que pagó. */
    @Test
    void el_cobro_sale_en_las_citas_de_la_clienta() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);
        cobrar(cita, """
                {"importe":18,"metodoPago":"EFECTIVO"}
                """);

        var r = conToken(jwtService.generateToken(ana), HttpMethod.GET, "/api/citas/mis-citas", null);

        JsonNode suya = json.readTree(r.getBody()).get(0);
        assertThat(suya.path("id").asLong()).isEqualTo(cita.getId());
        assertThat(suya.path("cobro").path("importe").decimalValue()).isEqualByComparingTo("18");
    }

    /** Pagada por adelantado: ya no la cancela ella (lo cobrado seguiría en la caja). */
    @Test
    void la_clienta_no_puede_cancelar_una_cita_cobrada() throws Exception {
        Cita cita = cita(DENTRO_DE_UNA_SEMANA, EstadoCita.CONFIRMADA);
        cobrar(cita, """
                {"importe":20,"metodoPago":"BIZUM"}
                """);

        var r = conToken(jwtService.generateToken(ana), HttpMethod.PATCH, "/api/citas/" + cita.getId() + "/cancelar", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cobrada.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.COMPLETADA);
    }

    // ---------------------------------------------------------------- no se presentó

    @Test
    void marcar_que_no_se_presento_en_una_cita_que_ya_ha_empezado() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);

        var r = noSePresento(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("estado").asText()).isEqualTo("NO_PRESENTADA");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.NO_PRESENTADA);
    }

    @Test
    void no_se_marca_que_no_se_presento_antes_de_que_empiece_la_cita() throws Exception {
        Cita cita = cita(DENTRO_DE_UNA_SEMANA, EstadoCita.CONFIRMADA);

        var r = noSePresento(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("Solo se puede marcar que la clienta no vino cuando la cita ya ha empezado.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.CONFIRMADA);
    }

    @Test
    void no_se_marca_que_no_se_presento_en_una_cita_cancelada() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CANCELADA);

        var r = noSePresento(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita está cancelada.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.CANCELADA);
    }

    @Test
    void no_se_marca_que_no_se_presento_en_una_cita_cobrada() throws Exception {
        Cita cita = cita(AYER, EstadoCita.CONFIRMADA);
        cobrar(cita, """
                {"importe":20,"metodoPago":"TARJETA"}
                """);

        var r = noSePresento(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cobrada.");
        assertThat(citas.findById(cita.getId()).orElseThrow().getEstado()).isEqualTo(EstadoCita.COMPLETADA);
    }

    @Test
    void marcar_dos_veces_que_no_se_presento_responde_409() throws Exception {
        Cita cita = cita(AYER, EstadoCita.NO_PRESENTADA);

        var r = noSePresento(cita);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("Ya está marcado que la clienta no vino.");
    }

    @Test
    void marcar_que_no_se_presento_en_una_cita_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.PATCH, "/api/admin/citas/99999999/no-presentada", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Cita no encontrada con id: 99999999");
    }

    // ---------------------------------------------------------------- utilidades

    private Cita cita(LocalDateTime inicio, EstadoCita estado) {
        return datos.cita(ana, datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 60), inicio, estado);
    }

    private boolean sinCobro(Cita cita) {
        return citas.findById(cita.getId()).orElseThrow().getCobro() == null;
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
    }

    private ResponseEntity<String> cobrar(Cita cita, String cuerpo) {
        return comoAdmin(HttpMethod.POST, "/api/admin/citas/" + cita.getId() + "/cobro", cuerpo);
    }

    private ResponseEntity<String> noSePresento(Cita cita) {
        return comoAdmin(HttpMethod.PATCH, "/api/admin/citas/" + cita.getId() + "/no-presentada", null);
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        return conToken(jwtService.generateToken(admin), metodo, url, cuerpo);
    }

    private ResponseEntity<String> conToken(String token, HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(token);
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
