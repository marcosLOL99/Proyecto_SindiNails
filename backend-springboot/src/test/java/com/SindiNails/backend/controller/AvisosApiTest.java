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
import com.SindiNails.backend.support.RelojFijo;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Los avisos del resumen del panel (GET /api/admin/avisos): las citas sin cerrar (las de los 30 días anteriores a hoy
 * que ya pasaron sin cobrarse, cancelarse ni marcarse «No vino») y las trabajadoras que pueden recibir citas pero no
 * tienen horario habitual (no se les crean turnos).
 *
 * Reloj congelado: hoy es el martes 15/01/2030 a las 10:00. La base de datos es compartida y otros tests dejan citas y
 * trabajadoras: se comprueba que salen (o no) las de cada test.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class, RelojFijo.class})
class AvisosApiTest {

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired RepositorioCita citas;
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
                .telefono("600000001").password("x").role(Role.ADMIN).build());
        ana = datos.clienta("Ana");
        sindi = datos.trabajadora("Sindi");
        manicura = datos.servicio("Manicura", 30);
    }

    @Test
    void sin_cerrar_son_las_citas_de_los_30_dias_anteriores_sin_cobrar_ni_cancelar_ni_no_vino_de_la_mas_antigua_a_la_mas_nueva()
            throws Exception {
        Cita ayer = cita(LocalDateTime.of(2030, 1, 14, 17, 0), EstadoCita.CONFIRMADA);
        Cita haceTreintaDias = cita(LocalDateTime.of(2029, 12, 16, 10, 0), EstadoCita.PENDIENTE);
        Cita haceTreintaYUno = cita(LocalDateTime.of(2029, 12, 15, 10, 0), EstadoCita.CONFIRMADA);
        Cita deHoy = cita(LocalDateTime.of(2030, 1, 15, 9, 0), EstadoCita.CONFIRMADA); // está en «por cobrar» de la caja
        Cita cobrada = cita(LocalDateTime.of(2030, 1, 14, 11, 0), EstadoCita.COMPLETADA);
        cobrada.setCobro(new Cobro(new BigDecimal("20.00"), MetodoPago.EFECTIVO, LocalDateTime.of(2030, 1, 14, 11, 30)));
        citas.save(cobrada);
        Cita cancelada = cita(LocalDateTime.of(2030, 1, 13, 10, 0), EstadoCita.CANCELADA);
        Cita noVino = cita(LocalDateTime.of(2030, 1, 13, 11, 0), EstadoCita.NO_PRESENTADA);
        Cita completadaSinCobro = cita(LocalDateTime.of(2030, 1, 13, 12, 0), EstadoCita.COMPLETADA); // de antes de los cobros

        JsonNode sinCerrar = avisos().path("sinCerrar");

        List<Long> ids = ids(sinCerrar);
        assertThat(ids).doesNotContain(haceTreintaYUno.getId(), deHoy.getId(), cobrada.getId(), cancelada.getId(),
                noVino.getId(), completadaSinCobro.getId());
        assertThat(ids.stream().filter(id -> id.equals(ayer.getId()) || id.equals(haceTreintaDias.getId())))
                .containsExactly(haceTreintaDias.getId(), ayer.getId());
        JsonNode deAyer = StreamSupport.stream(sinCerrar.spliterator(), false)
                .filter(c -> c.path("id").asLong() == ayer.getId()).findFirst().orElseThrow();
        assertThat(deAyer.path("cliente").path("nombre").asText()).isEqualTo("Ana");
        assertThat(deAyer.path("servicio").path("nombre").asText()).isEqualTo("Manicura");
    }

    @Test
    void sin_horario_son_las_trabajadoras_que_pueden_recibir_citas_y_no_tienen_horario_habitual() throws Exception {
        Trabajador conHorario = datos.trabajadora("Bea");
        Trabajador inactiva = datos.trabajadoraInactiva("Carla");
        var r = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + conHorario.getId() + "/horario",
                "{\"tramos\":[{\"dia\":\"MONDAY\",\"horaInicio\":\"10:00\",\"horaFin\":\"14:00\"}]}");
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);

        JsonNode sinHorario = avisos().path("sinHorario");

        assertThat(ids(sinHorario)).contains(sindi.getId()).doesNotContain(conHorario.getId(), inactiva.getId());
        JsonNode deSindi = StreamSupport.stream(sinHorario.spliterator(), false)
                .filter(t -> t.path("id").asLong() == sindi.getId()).findFirst().orElseThrow();
        assertThat(deSindi.path("nombre").asText()).isEqualTo("Sindi");
        assertThat(deSindi.path("color").asText()).isEqualTo("ROSA");
    }

    @Test
    void una_clienta_no_ve_los_avisos() {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(ana));
        assertThat(http.exchange("/api/admin/avisos", HttpMethod.GET, new HttpEntity<>(null, h), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private Cita cita(LocalDateTime inicio, EstadoCita estado) {
        return datos.cita(ana, sindi, manicura, inicio, estado);
    }

    private static List<Long> ids(JsonNode lista) {
        return StreamSupport.stream(lista.spliterator(), false).map(x -> x.path("id").asLong()).toList();
    }

    private JsonNode avisos() throws Exception {
        var r = comoAdmin(HttpMethod.GET, "/api/admin/avisos", null);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody());
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
