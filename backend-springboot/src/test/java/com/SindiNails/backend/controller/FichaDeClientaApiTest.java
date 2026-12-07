package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.Cobro;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.MetodoPago;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;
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
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static java.time.format.DateTimeFormatter.ISO_LOCAL_DATE_TIME;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * La ficha de una clienta en el panel (GET /api/admin/clientes/{id}/ficha): sus datos, el resumen (lo gastado, las
 * visitas, la última visita, las veces que no vino y las citas canceladas) y todas sus citas, de la más nueva a la
 * más antigua. Una visita es una cita completada (cobrada, o completada antes de que hubiera cobros). Y la última
 * visita de cada clienta en la lista (GET /api/admin/clientes).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class FichaDeClientaApiTest {

    private static final LocalDateTime HACE_UN_MES = LocalDateTime.now().minusMonths(1).withHour(10).withMinute(0).withSecond(0).withNano(0);

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired RepositorioCita citas;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario laura;
    private Trabajador sindi;
    private ServicioLocal manicura;

    @BeforeEach
    void datosBase() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password(passwordEncoder.encode("secreta1")).role(Role.ADMIN).build());
        laura = datos.clienta("Laura");
        sindi = datos.trabajadora("Sindi");
        manicura = datos.servicio("Manicura", 30);
    }

    @Test
    void resume_lo_gastado_las_visitas_las_faltas_y_las_cancelaciones() throws Exception {
        cobrada(HACE_UN_MES, "20.00");
        cobrada(HACE_UN_MES.plusDays(7), "25.50");
        Cita sinCobro = datos.cita(laura, sindi, manicura, HACE_UN_MES.plusDays(10), EstadoCita.COMPLETADA);
        datos.cita(laura, sindi, manicura, HACE_UN_MES.plusDays(14), EstadoCita.NO_PRESENTADA);
        datos.cita(laura, sindi, manicura, HACE_UN_MES.plusDays(15), EstadoCita.CANCELADA);
        datos.cita(laura, sindi, manicura, LocalDateTime.now().plusDays(3).withNano(0), EstadoCita.CONFIRMADA);

        JsonNode ficha = ficha(laura);

        assertThat(ficha.path("clienta").path("nombre").asText()).isEqualTo("Laura");
        assertThat(ficha.path("gastado").decimalValue()).isEqualByComparingTo("45.50");
        assertThat(ficha.path("visitas").asInt()).isEqualTo(3);
        assertThat(ficha.path("clienta").path("ultimaVisita").asText()).isEqualTo(sinCobro.getFechaHoraInicio().format(ISO_LOCAL_DATE_TIME));
        assertThat(ficha.path("noVino").asInt()).isEqualTo(1);
        assertThat(ficha.path("canceladas").asInt()).isEqualTo(1);
        assertThat(estados(ficha.path("citas")))
                .containsExactly("CONFIRMADA", "CANCELADA", "NO_PRESENTADA", "COMPLETADA", "COMPLETADA", "COMPLETADA");
    }

    @Test
    void una_clienta_sin_citas_no_ha_gastado_nada_ni_ha_venido_nunca() throws Exception {
        JsonNode ficha = ficha(laura);

        assertThat(ficha.path("gastado").decimalValue()).isEqualByComparingTo("0");
        assertThat(ficha.path("visitas").asInt()).isZero();
        assertThat(ficha.path("clienta").path("ultimaVisita").isNull()).isTrue();
        assertThat(ficha.path("citas")).isEmpty();
    }

    @Test
    void solo_cuentan_las_citas_de_esa_clienta() throws Exception {
        Usuario ana = datos.clienta("Ana");
        Cita deAna = datos.cita(ana, sindi, manicura, HACE_UN_MES, EstadoCita.COMPLETADA);
        deAna.setCobro(new Cobro(new BigDecimal("30.00"), MetodoPago.BIZUM, HACE_UN_MES));
        citas.save(deAna);

        JsonNode ficha = ficha(laura);

        assertThat(ficha.path("gastado").decimalValue()).isEqualByComparingTo("0");
        assertThat(ficha.path("citas")).isEmpty();
    }

    @Test
    void la_lista_dice_la_ultima_visita_de_cada_clienta() throws Exception {
        cobrada(HACE_UN_MES, "20.00");
        Cita ultima = cobrada(HACE_UN_MES.plusDays(7), "20.00");
        datos.cita(laura, sindi, manicura, HACE_UN_MES.plusDays(9), EstadoCita.NO_PRESENTADA);
        Usuario nueva = datos.clienta("Nueva");

        JsonNode lista = json.readTree(get("/api/admin/clientes", admin).getBody());

        assertThat(deLaLista(lista, laura).path("ultimaVisita").asText()).isEqualTo(ultima.getFechaHoraInicio().format(ISO_LOCAL_DATE_TIME));
        assertThat(deLaLista(lista, nueva).path("ultimaVisita").isNull()).isTrue();
    }

    /** Una cita completada que aún no ha empezado (cobrada por adelantado, o un error) no es una visita todavía. */
    @Test
    void una_cita_completada_que_aun_no_ha_empezado_no_cuenta_como_visita() throws Exception {
        Cita pasada = cobrada(HACE_UN_MES, "20.00");
        cobrada(LocalDateTime.now().plusDays(2).withNano(0), "20.00");

        JsonNode ficha = ficha(laura);
        JsonNode lista = json.readTree(get("/api/admin/clientes", admin).getBody());

        assertThat(ficha.path("visitas").asInt()).isEqualTo(1);
        assertThat(ficha.path("clienta").path("ultimaVisita").asText()).isEqualTo(pasada.getFechaHoraInicio().format(ISO_LOCAL_DATE_TIME));
        assertThat(deLaLista(lista, laura).path("ultimaVisita").asText()).isEqualTo(pasada.getFechaHoraInicio().format(ISO_LOCAL_DATE_TIME));
        assertThat(ficha.path("gastado").decimalValue()).isEqualByComparingTo("40.00");
    }

    @Test
    void la_ficha_de_una_clienta_que_no_existe_responde_404() throws Exception {
        var r = get("/api/admin/clientes/99999999/ficha", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(json.readTree(r.getBody()).path("message").asText()).isEqualTo("Clienta no encontrada con id: 99999999");
    }

    @Test
    void una_administradora_no_tiene_ficha_de_clienta() {
        assertThat(get("/api/admin/clientes/" + admin.getId() + "/ficha", admin).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void una_clienta_no_ve_fichas() {
        assertThat(get("/api/admin/clientes/" + laura.getId() + "/ficha", laura).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private Cita cobrada(LocalDateTime inicio, String importe) {
        Cita cita = datos.cita(laura, sindi, manicura, inicio, EstadoCita.COMPLETADA);
        cita.setCobro(new Cobro(new BigDecimal(importe), MetodoPago.TARJETA, inicio.plusMinutes(40)));
        return citas.save(cita);
    }

    private List<String> estados(JsonNode lista) {
        return StreamSupport.stream(lista.spliterator(), false).map(c -> c.path("estado").asText()).toList();
    }

    private JsonNode deLaLista(JsonNode lista, Usuario clienta) {
        return StreamSupport.stream(lista.spliterator(), false)
                .filter(c -> c.path("id").asLong() == clienta.getId()).findFirst().orElseThrow();
    }

    private JsonNode ficha(Usuario clienta) throws Exception {
        var r = get("/api/admin/clientes/" + clienta.getId() + "/ficha", admin);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody());
    }

    private ResponseEntity<String> get(String url, Usuario quien) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange(url, HttpMethod.GET, new HttpEntity<>(null, h), String.class);
    }
}
