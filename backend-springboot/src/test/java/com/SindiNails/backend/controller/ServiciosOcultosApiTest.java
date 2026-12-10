package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Usuario;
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
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Servicios ocultos (Fase 9): un servicio se oculta sin borrarlo. Deja de salir en el catálogo público y las
 * clientas no lo pueden reservar, pero el panel lo sigue viendo (con "oculto") y el salón puede dar cita con él.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class ServiciosOcultosApiTest {

    /** Días propios de esta clase, lejos de los de otros tests (la base de datos es compartida). */
    private static final LocalDate DIA = LocalDate.of(2032, 3, 10);

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired JwtService jwtService;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private long tipo;

    @BeforeEach
    void unaAdministradoraYUnaCategoria() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
        tipo = datos.servicio("Base", 30).getTipoServicio().getId();
    }

    @Test
    void la_administracion_crea_un_servicio_oculto_y_el_panel_lo_ve_como_oculto() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/servicios", servicioJson("Retirar gel", true));

        long id = json.readTree(r.getBody()).path("id").asLong();
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(r.getBody()).isEqualTo("""
                {"id":%d,"nombre":"Retirar gel","descripcion":"x","precio":20.0,"duracionEnMinutos":30,"tipoServicio":{"id":%d,"nombre":"Manicura"},"oculto":true}"""
                .formatted(id, tipo));
        assertThat(comoAdmin(HttpMethod.GET, "/api/admin/servicios", null).getBody()).contains("""
                {"id":%d,"nombre":"Retirar gel","descripcion":"x","precio":20.0,"duracionEnMinutos":30,"tipoServicio":{"id":%d,"nombre":"Manicura"},"oculto":true}"""
                .formatted(id, tipo));
    }

    @Test
    void un_servicio_oculto_no_sale_en_el_catalogo_publico() throws Exception {
        long oculto = nuevoServicio("Retirar gel", true);
        long visible = nuevoServicio("Semipermanente", false);

        String catalogo = http.getForEntity("/api/servicios", String.class).getBody();
        String deSuTipo = http.getForEntity("/api/servicios?tipoServicioId=" + tipo, String.class).getBody();

        for (String lista : new String[] {catalogo, deSuTipo}) {
            assertThat(lista).contains("\"id\":" + visible + ",").doesNotContain("\"id\":" + oculto + ",");
        }
        var suFicha = http.getForEntity("/api/servicios/" + oculto, String.class);
        assertThat(suFicha.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(json.readTree(suFicha.getBody()).path("message").asText())
                .isEqualTo("Servicio no encontrado con id: " + oculto);
    }

    /** La edición sustituye todos los campos: sin "oculto", el servicio queda visible. */
    @Test
    void ocultar_y_volver_a_mostrar_un_servicio() throws Exception {
        long id = nuevoServicio("Semipermanente", false);

        var ocultar = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + id, servicioJson("Semipermanente", true));
        assertThat(json.readTree(ocultar.getBody()).path("oculto").asBoolean()).isTrue();
        assertThat(http.getForEntity("/api/servicios/" + id, String.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        var mostrar = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + id, """
                {"nombre":"Semipermanente","descripcion":"x","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted(tipo));
        assertThat(json.readTree(mostrar.getBody()).path("oculto").asBoolean()).isFalse();
        assertThat(http.getForEntity("/api/servicios/" + id, String.class).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void una_clienta_no_puede_reservar_un_servicio_oculto() throws Exception {
        long oculto = nuevoServicio("Retirar gel", true);
        Trabajador sindi = datos.trabajadora("Sindi");
        datos.turno(sindi, DIA, "10:00", "14:00");
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(datos.clienta("Laura")));

        var r = http.exchange("/api/citas", HttpMethod.POST, new HttpEntity<>("""
                {"idServicio":%d,"idTrabajador":%d,"fechaHoraInicio":"%sT10:00:00"}
                """.formatted(oculto, sindi.getId(), DIA), h), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(json.readTree(r.getBody()).path("message").asText()).isEqualTo("Este servicio no se puede reservar.");
    }

    @Test
    void el_salon_si_puede_dar_cita_con_un_servicio_oculto() throws Exception {
        long oculto = nuevoServicio("Retirar gel", true);
        Trabajador sindi = datos.trabajadora("Sindi");
        datos.turno(sindi, DIA, "10:00", "14:00");
        Usuario laura = datos.clienta("Laura");

        var r = comoAdmin(HttpMethod.POST, "/api/admin/citas", """
                {"idServicio":%d,"idTrabajador":%d,"idCliente":%d,"fechaHoraInicio":"%sT11:00:00"}
                """.formatted(oculto, sindi.getId(), laura.getId(), DIA));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    // ---------------------------------------------------------------- utilidades

    private String servicioJson(String nombre, boolean oculto) {
        return """
                {"nombre":"%s","descripcion":"x","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d,"oculto":%b}
                """.formatted(nombre, tipo, oculto);
    }

    private long nuevoServicio(String nombre, boolean oculto) throws Exception {
        return json.readTree(comoAdmin(HttpMethod.POST, "/api/admin/servicios", servicioJson(nombre, oculto)).getBody())
                .path("id").asLong();
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
