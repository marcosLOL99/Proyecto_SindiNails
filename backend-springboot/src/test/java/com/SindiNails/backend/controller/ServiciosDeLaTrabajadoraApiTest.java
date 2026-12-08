package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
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
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Qué servicios hace cada trabajadora y su color en la agenda (Fase 9). La reserva de las clientas solo ofrece
 * a quien hace el servicio; el salón puede dar la cita igualmente. Lo nuevo (un servicio, una trabajadora) es
 * para todas: un servicio nuevo lo hacen las trabajadoras activas.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class ServiciosDeLaTrabajadoraApiTest {

    private static final LocalDate DIA = LocalDate.of(2032, 4, 14);

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired JwtService jwtService;
    @Autowired ObjectMapper json;

    private Usuario admin;

    @BeforeEach
    void unaAdministradora() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
    }

    private ResponseEntity<String> como(Usuario quien, HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        return como(admin, metodo, url, cuerpo);
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText();
    }

    private JsonNode delPanel(Trabajador t) throws Exception {
        return StreamSupport.stream(json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/trabajadores", null).getBody())
                        .spliterator(), false)
                .filter(n -> n.path("id").asLong() == t.getId()).findFirst().orElseThrow();
    }

    private static List<Long> ids(JsonNode lista) {
        List<Long> ids = new ArrayList<>();
        lista.forEach(n -> ids.add(n.isObject() ? n.path("id").asLong() : n.asLong()));
        return ids;
    }

    private String datosDe(String nombre, String color, List<Long> servicios) {
        return """
                {"nombre":"%s","apellidos":"Ruiz","activo":true,"color":"%s","servicios":%s}
                """.formatted(nombre, color, servicios);
    }

    @Test
    void el_panel_ve_de_cada_trabajadora_su_color_y_los_servicios_que_hace() throws Exception {
        var manicura = datos.servicio("Manicura", 30);
        var pedicura = datos.servicio("Pedicura", 60);
        var sindi = datos.trabajadora("Sindi");
        datos.noHace(sindi, pedicura);

        JsonNode deSindi = delPanel(sindi);

        assertThat(deSindi.path("color").asText()).isEqualTo("ROSA");
        assertThat(ids(deSindi.path("servicios"))).contains(manicura.getId()).doesNotContain(pedicura.getId());
    }

    @Test
    void la_administracion_crea_una_trabajadora_con_su_color_y_sus_servicios() throws Exception {
        var manicura = datos.servicio("Manicura", 30);
        var pedicura = datos.servicio("Pedicura", 60);

        var r = comoAdmin(HttpMethod.POST, "/api/admin/trabajadores",
                datosDe("Laura", "SALVIA", List.of(pedicura.getId(), manicura.getId())));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode cuerpo = json.readTree(r.getBody());
        assertThat(cuerpo.path("color").asText()).isEqualTo("SALVIA");
        assertThat(ids(cuerpo.path("servicios"))).containsExactly(manicura.getId(), pedicura.getId());
    }

    @Test
    void editar_una_trabajadora_sustituye_sus_servicios_y_su_color() throws Exception {
        var manicura = datos.servicio("Manicura", 30);
        var pedicura = datos.servicio("Pedicura", 60);
        var sindi = datos.trabajadora("Sindi");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId(),
                datosDe("Sindi", "CIRUELA", List.of(pedicura.getId())));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("color").asText()).isEqualTo("CIRUELA");
        assertThat(ids(delPanel(sindi).path("servicios"))).contains(pedicura.getId()).doesNotContain(manicura.getId());
        assertThat(delPanel(sindi).path("color").asText()).isEqualTo("CIRUELA");
    }

    @Test
    void una_trabajadora_puede_no_hacer_ningun_servicio() throws Exception {
        var sindi = datos.trabajadora("Sindi");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId(), datosDe("Sindi", "ROSA", List.of()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(delPanel(sindi).path("servicios")).isEmpty();
    }

    @Test
    void sin_color_o_sin_la_lista_de_servicios_responde_400() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/trabajadores", """
                {"nombre":"Laura","apellidos":"Ruiz","activo":true}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("Elige un color. Indica los servicios que hace.");
    }

    @Test
    void un_color_que_no_es_de_la_paleta_responde_400() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/trabajadores", datosDe("Laura", "FUCSIA", List.of()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La petición no tiene un formato válido.");
    }

    @Test
    void un_servicio_que_no_existe_responde_404_y_no_cambia_nada() throws Exception {
        var manicura = datos.servicio("Manicura", 30);
        var sindi = datos.trabajadora("Sindi");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId(),
                datosDe("Otra", "AGUA", List.of(manicura.getId(), 999_999L)));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Servicio no encontrado con id: 999999");
        assertThat(delPanel(sindi).path("nombre").asText()).isEqualTo("Sindi");
        assertThat(ids(delPanel(sindi).path("servicios"))).contains(manicura.getId());
    }

    @Test
    void para_reservar_solo_salen_las_trabajadoras_activas_que_hacen_el_servicio() throws Exception {
        var pedicura = datos.servicio("Pedicura", 60);
        var sindi = datos.trabajadora("Sindi");
        var ana = datos.trabajadora("Ana");
        var lucia = datos.trabajadoraInactiva("Lucía");
        datos.noHace(ana, pedicura);

        var r = http.getForEntity("/api/trabajadores?servicioId=" + pedicura.getId(), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(ids(json.readTree(r.getBody()))).contains(sindi.getId())
                .doesNotContain(ana.getId(), lucia.getId());
        assertThat(ids(json.readTree(http.getForEntity("/api/trabajadores", String.class).getBody())))
                .contains(sindi.getId(), ana.getId());
    }

    @Test
    void una_clienta_no_reserva_con_una_trabajadora_que_no_hace_el_servicio_y_el_salon_si() throws Exception {
        var pedicura = datos.servicio("Pedicura", 60);
        var ana = datos.trabajadora("Ana");
        datos.noHace(ana, pedicura);
        datos.turno(ana, DIA, "10:00", "14:00");
        var clienta = datos.clienta("Marta");
        String reserva = """
                {"idServicio":%d,"idTrabajador":%d,"fechaHoraInicio":"%sT10:00:00"%s}
                """;

        var deLaClienta = como(clienta, HttpMethod.POST, "/api/citas",
                reserva.formatted(pedicura.getId(), ana.getId(), DIA, ""));
        var delSalon = comoAdmin(HttpMethod.POST, "/api/admin/citas",
                reserva.formatted(pedicura.getId(), ana.getId(), DIA, ",\"idCliente\":" + clienta.getId()));

        assertThat(deLaClienta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(deLaClienta)).isEqualTo("Esta trabajadora no hace este servicio.");
        assertThat(delSalon.getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void un_servicio_nuevo_lo_hacen_todas_las_trabajadoras_activas() throws Exception {
        var sindi = datos.trabajadora("Sindi");
        var lucia = datos.trabajadoraInactiva("Lucía");
        long tipo = datos.servicio("Base", 30).getTipoServicio().getId();

        var r = comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                {"nombre":"Nuevo","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted(tipo));

        long nuevo = json.readTree(r.getBody()).path("id").asLong();
        assertThat(ids(delPanel(sindi).path("servicios"))).contains(nuevo);
        assertThat(ids(delPanel(lucia).path("servicios"))).doesNotContain(nuevo);
    }

    @Test
    void un_servicio_que_hacen_trabajadoras_se_puede_borrar_si_no_tiene_citas() throws Exception {
        var sindi = datos.trabajadora("Sindi");
        ServicioLocal efimero = datos.servicio("Efímero", 30);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/servicios/" + efimero.getId(), null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(ids(delPanel(sindi).path("servicios"))).doesNotContain(efimero.getId());
    }

    /**
     * Darle a una trabajadora un servicio justo mientras se borra: nunca un 500 (el servicio llegaría a la lista
     * cuando ya no existe). Una carrera no se da siempre: se repite en varias rondas.
     */
    @Test
    void dar_un_servicio_mientras_se_borra_no_da_500() throws Exception {
        var sindi = datos.trabajadora("Sindi");
        List<String> resultados = new ArrayList<>();
        ExecutorService hilos = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < 20; i++) {
                long servicio = datos.servicio("Carrera" + i, 30).getId();
                var salida = new CountDownLatch(1);
                var dar = hilos.submit(() -> {
                    salida.await();
                    return comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId(),
                            datosDe("Sindi", "ROSA", List.of(servicio)));
                });
                var borrar = hilos.submit(() -> {
                    salida.await();
                    return comoAdmin(HttpMethod.DELETE, "/api/admin/servicios/" + servicio, null);
                });
                salida.countDown();
                HttpStatusCode dado = dar.get(60, TimeUnit.SECONDS).getStatusCode();
                HttpStatusCode borrado = borrar.get(60, TimeUnit.SECONDS).getStatusCode();
                resultados.add(dado.is5xxServerError() || borrado.is5xxServerError() ? "500" : "bien");
            }
        } finally {
            hilos.shutdownNow();
        }
        assertThat(resultados).doesNotContain("500");
    }
}
