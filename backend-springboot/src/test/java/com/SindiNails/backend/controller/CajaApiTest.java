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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * La caja de un día (GET /api/admin/caja?dia=…): los cobros hechos ese día (cuenta la hora del cobro, no la de
 * la cita), los totales por método de pago y lo que queda por cobrar (citas de ese día que ya han empezado,
 * sin cobrar, sin cancelar y sin «No vino»).
 *
 * La base de datos es compartida: cada test usa un día pasado propio, en el que ningún otro test cobra nada.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class CajaApiTest {

    private static final LocalDate DIA = LocalDate.of(2025, 2, 11);

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired RepositorioCita citas;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario ana;
    private Trabajador sindi;
    private ServicioLocal manicura;

    @BeforeEach
    void datosBase() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password(passwordEncoder.encode("secreta1")).role(Role.ADMIN).build());
        ana = datos.clienta("Ana");
        sindi = datos.trabajadora("Sindi");
        manicura = datos.servicio("Manicura", 30);
    }

    @Test
    void suma_los_cobros_del_dia_por_metodo_de_pago() throws Exception {
        cobrada(DIA.atTime(10, 0), "20.00", MetodoPago.TARJETA, DIA.atTime(10, 40));
        cobrada(DIA.atTime(11, 0), "14.50", MetodoPago.EFECTIVO, DIA.atTime(11, 35));
        cobrada(DIA.atTime(12, 0), "5.50", MetodoPago.EFECTIVO, DIA.atTime(12, 30));

        JsonNode caja = caja(DIA);

        assertThat(caja.path("cobros")).hasSize(3);
        assertThat(caja.path("total").decimalValue()).isEqualByComparingTo("40.00");
        assertThat(caja.path("totalesPorMetodo").path("EFECTIVO").decimalValue()).isEqualByComparingTo("20.00");
        assertThat(caja.path("totalesPorMetodo").path("TARJETA").decimalValue()).isEqualByComparingTo("20.00");
        assertThat(caja.path("totalesPorMetodo").path("BIZUM").decimalValue()).isEqualByComparingTo("0");
    }

    @Test
    void los_cobros_van_por_la_hora_del_cobro() throws Exception {
        LocalDate otroDia = DIA.plusDays(1);
        cobrada(otroDia.atTime(10, 0), "30.00", MetodoPago.BIZUM, otroDia.atTime(10, 30));
        cobrada(otroDia.atTime(11, 0), "12.00", MetodoPago.BIZUM, otroDia.plusDays(1).atTime(9, 0)); // al día siguiente

        JsonNode caja = caja(otroDia);

        assertThat(horas(caja.path("cobros"), "cobro")).containsExactly("2025-02-12T10:30:00");
        assertThat(caja.path("total").decimalValue()).isEqualByComparingTo("30.00");
    }

    @Test
    void por_cobrar_son_las_citas_del_dia_ya_empezadas_sin_cobrar_ni_cancelar_ni_no_vino() throws Exception {
        LocalDate dia = DIA.plusDays(3);
        datos.cita(ana, sindi, manicura, dia.atTime(10, 0), EstadoCita.CONFIRMADA);
        datos.cita(ana, sindi, manicura, dia.atTime(9, 0), EstadoCita.PENDIENTE);
        datos.cita(ana, sindi, manicura, dia.atTime(11, 0), EstadoCita.CANCELADA);
        datos.cita(ana, sindi, manicura, dia.atTime(12, 0), EstadoCita.NO_PRESENTADA);
        cobrada(dia.atTime(13, 0), "20.00", MetodoPago.TARJETA, dia.atTime(13, 30));

        JsonNode caja = caja(dia);

        assertThat(horas(caja.path("porCobrar"), null)).containsExactly("2025-02-14T09:00:00", "2025-02-14T10:00:00");
    }

    @Test
    void una_cita_a_las_00_00_del_dia_siguiente_no_esta_por_cobrar_en_este() throws Exception {
        LocalDate dia = DIA.plusDays(5);
        datos.cita(ana, sindi, manicura, dia.atTime(23, 0), EstadoCita.CONFIRMADA);
        datos.cita(ana, sindi, manicura, dia.plusDays(1).atStartOfDay(), EstadoCita.CONFIRMADA);

        assertThat(horas(caja(dia).path("porCobrar"), null)).containsExactly("2025-02-16T23:00:00");
        assertThat(horas(caja(dia.plusDays(1)).path("porCobrar"), null)).containsExactly("2025-02-17T00:00:00");
    }

    @Test
    void no_estan_por_cobrar_las_citas_que_aun_no_han_empezado() throws Exception {
        LocalDateTime dentroDeUnaHora = LocalDateTime.now().plusHours(1).withSecond(0).withNano(0);
        Cita futura = datos.cita(ana, sindi, manicura, dentroDeUnaHora, EstadoCita.CONFIRMADA);

        JsonNode caja = caja(dentroDeUnaHora.toLocalDate());

        assertThat(StreamSupport.stream(caja.path("porCobrar").spliterator(), false)
                .map(c -> c.path("id").asLong())).doesNotContain(futura.getId());
    }

    @Test
    void un_dia_sin_cobros_suma_cero() throws Exception {
        JsonNode caja = caja(DIA.minusDays(30));

        assertThat(caja.path("cobros")).isEmpty();
        assertThat(caja.path("total").decimalValue()).isEqualByComparingTo("0");
    }

    @Test
    void el_año_va_del_1_al_9998() throws Exception {
        var r = get("/api/admin/caja?dia=9999-12-31", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json.readTree(r.getBody()).path("message").asText()).isEqualTo("El año debe estar entre 1 y 9998.");
    }

    @Test
    void sin_dia_responde_400() throws Exception {
        var r = get("/api/admin/caja", admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json.readTree(r.getBody()).path("message").asText()).isEqualTo("Falta el parámetro dia.");
    }

    @Test
    void una_clienta_no_ve_la_caja() {
        assertThat(get("/api/admin/caja?dia=" + DIA, ana).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private void cobrada(LocalDateTime inicio, String importe, MetodoPago metodo, LocalDateTime cuando) {
        Cita cita = datos.cita(ana, sindi, manicura, inicio, EstadoCita.COMPLETADA);
        cita.setCobro(new Cobro(new BigDecimal(importe), metodo, cuando));
        citas.save(cita);
    }

    /** La hora de cada cita (o de su cobro), en el orden de la respuesta. */
    private List<String> horas(JsonNode lista, String delCobro) {
        return StreamSupport.stream(lista.spliterator(), false)
                .map(c -> delCobro == null ? c.path("fechaHoraInicio").asText() : c.path("cobro").path("fechaHora").asText())
                .toList();
    }

    private JsonNode caja(LocalDate dia) throws Exception {
        var r = get("/api/admin/caja?dia=" + dia, admin);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody());
    }

    private ResponseEntity<String> get(String url, Usuario quien) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange(url, HttpMethod.GET, new HttpEntity<>(null, h), String.class);
    }
}
