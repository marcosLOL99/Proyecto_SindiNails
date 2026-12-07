package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
import com.SindiNails.backend.support.DatosDePrueba;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * El catálogo de servicios y los tipos de servicio: el JSON que recibe el frontend (se compara entero, es el
 * contrato), crear y editar desde la administración, cambiar un servicio de tipo y el 404 de un servicio que no
 * existe.
 *
 * Servidor real (RANDOM_PORT), como el resto de tests HTTP. No son @Transactional: cada test crea sus datos.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class CatalogoServiciosApiTest {

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired JwtService jwtService;
    @Autowired ObjectMapper json;

    @Test
    void la_administracion_puede_cambiar_un_servicio_de_tipo() throws Exception {
        var servicio = datos.servicio("Manicura", 60);
        var otroTipo = datos.servicio("Pedicura", 45).getTipoServicio();
        Usuario admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));

        var r = http.exchange("/api/admin/servicios/" + servicio.getId(), HttpMethod.PUT, new HttpEntity<>("""
                {"nombre":"Manicura","precio":20,"duracionEnMinutos":60,"tipoServicioId":%d}
                """.formatted(otroTipo.getId()), h), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).at("/tipoServicio/id").asLong()).isEqualTo(otroTipo.getId());
        var guardado = http.getForEntity("/api/servicios/" + servicio.getId(), String.class);
        assertThat(json.readTree(guardado.getBody()).at("/tipoServicio/id").asLong()).isEqualTo(otroTipo.getId());
    }

    @Test
    void un_servicio_sale_con_sus_datos_y_su_tipo() {
        var s = datos.servicio("Manicura rusa", 60);

        var r = http.getForEntity("/api/servicios/" + s.getId(), String.class);

        assertThat(resumen(r)).isEqualTo("""
                200 {"id":%d,"nombre":"Manicura rusa","descripcion":"Manicura rusa","precio":20.0,"duracionEnMinutos":60,"tipoServicio":{"id":%d,"nombre":"Manicura"}}"""
                .formatted(s.getId(), s.getTipoServicio().getId()));
    }

    @Test
    void la_administracion_crea_un_servicio_y_responde_201_con_el_servicio() throws Exception {
        var tipo = datos.servicio("Base", 30).getTipoServicio();

        var r = comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                {"nombre":"Pedicura","descripcion":"Completa","precio":25.5,"duracionEnMinutos":45,"tipoServicioId":%d}
                """.formatted(tipo.getId()));

        long id = json.readTree(r.getBody()).get("id").asLong();
        assertThat(resumen(r)).isEqualTo("""
                201 {"id":%d,"nombre":"Pedicura","descripcion":"Completa","precio":25.5,"duracionEnMinutos":45,"tipoServicio":{"id":%d,"nombre":"Manicura"},"oculto":false}"""
                .formatted(id, tipo.getId()));
    }

    @Test
    void la_administracion_edita_un_servicio_y_responde_200_con_el_servicio() {
        var s = datos.servicio("Manicura", 60);

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + s.getId(), """
                {"nombre":"Manicura gel","descripcion":"Con gel","precio":30,"duracionEnMinutos":75,"tipoServicioId":%d}
                """.formatted(s.getTipoServicio().getId()));

        assertThat(resumen(r)).isEqualTo("""
                200 {"id":%d,"nombre":"Manicura gel","descripcion":"Con gel","precio":30.0,"duracionEnMinutos":75,"tipoServicio":{"id":%d,"nombre":"Manicura"},"oculto":false}"""
                .formatted(s.getId(), s.getTipoServicio().getId()));
    }

    @Test
    void el_catalogo_filtrado_por_tipo_solo_tiene_los_servicios_de_ese_tipo() {
        var s = datos.servicio("Manicura francesa", 45);

        var r = http.getForEntity("/api/servicios?tipoServicioId=" + s.getTipoServicio().getId(), String.class);

        assertThat(resumen(r)).isEqualTo("""
                200 [{"id":%d,"nombre":"Manicura francesa","descripcion":"Manicura francesa","precio":20.0,"duracionEnMinutos":45,"tipoServicio":{"id":%d,"nombre":"Manicura"}}]"""
                .formatted(s.getId(), s.getTipoServicio().getId()));
    }

    /** La base de datos es compartida: se comprueba que el servicio del test está, no la lista entera. */
    @Test
    void el_catalogo_completo_incluye_cada_servicio_con_su_tipo() {
        var s = datos.servicio("Esmaltado", 30);

        var r = http.getForEntity("/api/servicios", String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody()).startsWith("[").contains("""
                {"id":%d,"nombre":"Esmaltado","descripcion":"Esmaltado","precio":20.0,"duracionEnMinutos":30,"tipoServicio":{"id":%d,"nombre":"Manicura"}}"""
                .formatted(s.getId(), s.getTipoServicio().getId()));
    }

    @Test
    void los_tipos_de_servicio_salen_con_id_y_nombre() {
        var tipo = datos.servicio("Uñas acrílicas", 90).getTipoServicio();

        var r = http.getForEntity("/api/tiposervicios", String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody()).startsWith("[").contains("""
                {"id":%d,"nombre":"Manicura"}""".formatted(tipo.getId()));
    }

    @Test
    void crear_o_editar_un_servicio_con_un_tipo_que_no_existe_responde_404_y_no_guarda_nada() throws Exception {
        var s = datos.servicio("Manicura", 60);
        String conTipoInexistente = """
                {"nombre":"Nuevo","descripcion":"x","precio":20,"duracionEnMinutos":30,"tipoServicioId":999999999}
                """;

        var crear = comoAdmin(HttpMethod.POST, "/api/admin/servicios", conTipoInexistente);
        var editar = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + s.getId(), conTipoInexistente);

        for (var r : java.util.List.of(crear, editar)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(json.readTree(r.getBody()).path("message").asText())
                    .isEqualTo("Tipo de servicio no encontrado con id: 999999999");
        }
        var guardado = json.readTree(http.getForEntity("/api/servicios/" + s.getId(), String.class).getBody());
        assertThat(guardado.path("nombre").asText()).isEqualTo("Manicura");
    }

    /** Las columnas son VARCHAR(255): un nombre o una descripción más largos se rechazan con su mensaje, no con un 500. */
    @Test
    void el_nombre_y_la_descripcion_de_un_servicio_no_pasan_de_255_caracteres() throws Exception {
        var tipo = datos.servicio("Base", 30).getTipoServicio();

        var r = comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                {"nombre":"%s","descripcion":"%s","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted("a".repeat(256), "b".repeat(256), tipo.getId()));
        var justo = comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                {"nombre":"%s","descripcion":"%s","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted("a".repeat(255), "b".repeat(255), tipo.getId()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json.readTree(r.getBody()).path("message").asText())
                .isEqualTo("La descripción no puede pasar de 255 caracteres. El nombre no puede pasar de 255 caracteres.");
        assertThat(justo.getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void editar_un_servicio_que_no_existe_responde_404() throws Exception {
        var tipo = datos.servicio("Base", 30).getTipoServicio();

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/999999999", """
                {"nombre":"Nuevo","descripcion":"x","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted(tipo.getId()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(json.readTree(r.getBody()).path("message").asText())
                .isEqualTo("Servicio no encontrado con id: 999999999");
    }

    @Test
    void pedir_un_servicio_que_no_existe_responde_404() {
        var r = http.getForEntity("/api/servicios/999999999", String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        Usuario admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }

    /** "estado cuerpo", para comparar las dos cosas a la vez. */
    private static String resumen(ResponseEntity<String> r) {
        return r.getStatusCode().value() + " " + r.getBody();
    }
}
