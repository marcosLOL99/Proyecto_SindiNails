package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Role;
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

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Las categorías del catálogo (tipos de servicio) y el orden del catálogo (Fase 9): crear, renombrar, borrar y
 * ordenar las categorías, y ordenar los servicios de cada una. El catálogo público sale en ese orden.
 *
 * La base de datos es compartida entre clases: se comprueba el orden de lo que crea cada test, no la lista entera.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class CategoriasDeServiciosApiTest {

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

    // ---------------------------------------------------------------- categorías

    @Test
    void la_administracion_crea_una_categoria_que_va_la_ultima() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/tiposervicios", """
                {"nombre":"Cejas"}
                """);

        long id = json.readTree(r.getBody()).path("id").asLong();
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(r.getBody()).isEqualTo("""
                {"id":%d,"nombre":"Cejas"}""".formatted(id));
        assertThat(idsDeCategorias()).last().isEqualTo(id);
    }

    @Test
    void una_categoria_necesita_nombre() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/tiposervicios", """
                {"nombre":"  "}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El nombre no puede estar vacío.");
    }

    /** La columna es VARCHAR(255): un nombre más largo se rechaza con su mensaje, no con un 500. */
    @Test
    void el_nombre_de_una_categoria_no_pasa_de_255_caracteres() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/tiposervicios", "{\"nombre\":\"%s\"}".formatted("a".repeat(256)));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El nombre no puede pasar de 255 caracteres.");
        assertThat(comoAdmin(HttpMethod.POST, "/api/admin/tiposervicios", "{\"nombre\":\"%s\"}".formatted("a".repeat(255)))
                .getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void la_administracion_renombra_una_categoria() throws Exception {
        long id = nuevaCategoria("Manos");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + id, """
                {"nombre":"Uñas de manos"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody()).isEqualTo("""
                {"id":%d,"nombre":"Uñas de manos"}""".formatted(id));
        assertThat(http.getForEntity("/api/tiposervicios", String.class).getBody())
                .contains("""
                        {"id":%d,"nombre":"Uñas de manos"}""".formatted(id));
    }

    @Test
    void renombrar_o_borrar_una_categoria_que_no_existe_responde_404() throws Exception {
        var renombrar = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/999999999", """
                {"nombre":"Nada"}
                """);
        var borrar = comoAdmin(HttpMethod.DELETE, "/api/admin/tiposervicios/999999999", null);

        for (var r : List.of(renombrar, borrar)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(mensaje(r)).isEqualTo("Tipo de servicio no encontrado con id: 999999999");
        }
    }

    @Test
    void la_administracion_borra_una_categoria_vacia() throws Exception {
        long id = nuevaCategoria("Temporal");

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/tiposervicios/" + id, null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(idsDeCategorias()).doesNotContain(id);
    }

    @Test
    void no_se_borra_una_categoria_con_servicios_aunque_esten_ocultos() throws Exception {
        long id = nuevaCategoria("Pies");
        nuevoServicio(id, "Pedicura", true);

        var r = comoAdmin(HttpMethod.DELETE, "/api/admin/tiposervicios/" + id, null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("No se puede borrar una categoría con servicios.");
        assertThat(idsDeCategorias()).contains(id);
    }

    /**
     * Un servicio que se crea en la categoría justo mientras se borra: nunca un 500, y nunca salen bien las dos
     * (quedaría un servicio sin categoría). Una carrera no se da siempre: se repite en varias rondas.
     */
    @Test
    void borrar_una_categoria_mientras_se_le_crea_un_servicio_no_salen_bien_las_dos_ni_da_500() throws Exception {
        List<String> resultados = new ArrayList<>();
        java.util.concurrent.ExecutorService hilos = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < 20; i++) {
                long id = nuevaCategoria("Carrera" + i);
                var salida = new java.util.concurrent.CountDownLatch(1);
                var crear = hilos.submit(() -> {
                    salida.await();
                    return comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                            {"nombre":"Nuevo","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                            """.formatted(id));
                });
                var borrar = hilos.submit(() -> {
                    salida.await();
                    return comoAdmin(HttpMethod.DELETE, "/api/admin/tiposervicios/" + id, null);
                });
                salida.countDown();
                HttpStatusCode creado = crear.get(60, java.util.concurrent.TimeUnit.SECONDS).getStatusCode();
                HttpStatusCode borrado = borrar.get(60, java.util.concurrent.TimeUnit.SECONDS).getStatusCode();
                resultados.add(creado.is5xxServerError() || borrado.is5xxServerError() ? "500"
                        : creado.is2xxSuccessful() && borrado.is2xxSuccessful() ? "las dos" : "una");
            }
        } finally {
            hilos.shutdownNow();
        }
        assertThat(resultados).doesNotContain("500", "las dos");
    }

    @Test
    void la_administracion_ordena_las_categorias() throws Exception {
        long primera = nuevaCategoria("Primera");
        long segunda = nuevaCategoria("Segunda");
        List<Long> nuevoOrden = new ArrayList<>(idsDeCategorias());
        nuevoOrden.remove(segunda);
        nuevoOrden.add(0, segunda);

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/orden", json.writeValueAsString(nuevoOrden));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(ids(json.readTree(r.getBody()))).isEqualTo(nuevoOrden);
        assertThat(idsDeCategorias()).isEqualTo(nuevoOrden);
        assertThat(idsDeCategorias().indexOf(segunda)).isLessThan(idsDeCategorias().indexOf(primera));
    }

    /** Si otra categoría se crea o se borra mientras se ordena, la lista ya no es la de la página: no se guarda. */
    @Test
    void ordenar_las_categorias_con_una_lista_que_no_coincide_responde_409_y_no_cambia_nada() throws Exception {
        nuevaCategoria("Una");
        List<Long> antes = idsDeCategorias();
        List<Long> sinLaUltima = antes.subList(0, antes.size() - 1).reversed();
        List<Long> conUnaRepetida = new ArrayList<>(antes.reversed());
        conUnaRepetida.set(0, conUnaRepetida.get(1));
        List<Long> conUnaQueNoExiste = new ArrayList<>(antes.reversed());
        conUnaQueNoExiste.add(999_999_999L);

        for (List<Long> lista : List.of(sinLaUltima, conUnaRepetida, conUnaQueNoExiste)) {
            var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/orden", json.writeValueAsString(lista));

            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(mensaje(r)).isEqualTo("La lista no coincide con las categorías actuales. Vuelve a cargar la página.");
        }
        assertThat(idsDeCategorias()).isEqualTo(antes);
    }

    // ---------------------------------------------------------------- servicios de cada categoría

    @Test
    void un_servicio_nuevo_va_el_ultimo_de_su_categoria() throws Exception {
        long categoria = nuevaCategoria("Manos");
        long a = nuevoServicio(categoria, "Semipermanente", false);
        long b = nuevoServicio(categoria, "Acrílicas", false);

        assertThat(idsDeServiciosDe(categoria)).containsExactly(a, b);
    }

    /** Ya ordenada (el orden no sigue a los ids), uno nuevo sigue yendo el último. */
    @Test
    void un_servicio_nuevo_va_el_ultimo_tambien_despues_de_ordenar_la_categoria() throws Exception {
        long categoria = nuevaCategoria("Manos");
        long a = nuevoServicio(categoria, "Semipermanente", false);
        long b = nuevoServicio(categoria, "Acrílicas", false);
        long c = nuevoServicio(categoria, "Retirar", false);
        comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + categoria + "/servicios/orden",
                json.writeValueAsString(List.of(c, a, b)));

        long d = nuevoServicio(categoria, "Francesa", false);

        assertThat(idsDeServiciosDe(categoria)).containsExactly(c, a, b, d);
    }

    @Test
    void editar_un_servicio_sin_cambiarlo_de_categoria_lo_deja_en_su_sitio() throws Exception {
        long categoria = nuevaCategoria("Manos");
        long a = nuevoServicio(categoria, "Semipermanente", false);
        long b = nuevoServicio(categoria, "Acrílicas", false);
        comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + categoria + "/servicios/orden",
                json.writeValueAsString(List.of(b, a)));

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + b, """
                {"nombre":"Acrílicas largas","precio":25,"duracionEnMinutos":45,"tipoServicioId":%d}
                """.formatted(categoria));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(idsDeServiciosDe(categoria)).containsExactly(b, a);
    }

    @Test
    void la_administracion_ordena_los_servicios_de_una_categoria() throws Exception {
        long categoria = nuevaCategoria("Manos");
        long a = nuevoServicio(categoria, "Semipermanente", false);
        long b = nuevoServicio(categoria, "Acrílicas", false);
        long c = nuevoServicio(categoria, "Retirar", false);

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + categoria + "/servicios/orden",
                json.writeValueAsString(List.of(c, a, b)));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(ids(json.readTree(r.getBody()))).containsExactly(c, a, b);
        assertThat(idsDeServiciosDe(categoria)).containsExactly(c, a, b);
    }

    @Test
    void ordenar_los_servicios_con_una_lista_que_no_coincide_responde_409() throws Exception {
        long categoria = nuevaCategoria("Manos");
        long a = nuevoServicio(categoria, "Semipermanente", false);
        long oculto = nuevoServicio(categoria, "Retirar", true);
        long deOtra = nuevoServicio(nuevaCategoria("Pies"), "Pedicura", false);

        for (List<Long> lista : List.of(List.of(a), List.of(oculto, a, deOtra), List.of(a, a))) {
            var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + categoria + "/servicios/orden",
                    json.writeValueAsString(lista));

            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(mensaje(r)).isEqualTo("La lista no coincide con los servicios de la categoría. Vuelve a cargar la página.");
        }
        assertThat(idsDeServiciosAdminDe(categoria)).containsExactly(a, oculto);
    }

    @Test
    void ordenar_los_servicios_de_una_categoria_que_no_existe_responde_404() throws Exception {
        var r = comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/999999999/servicios/orden", "[]");

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(r)).isEqualTo("Tipo de servicio no encontrado con id: 999999999");
    }

    @Test
    void un_servicio_que_cambia_de_categoria_va_el_ultimo_de_la_nueva() throws Exception {
        long manos = nuevaCategoria("Manos");
        long pies = nuevaCategoria("Pies");
        long pedicura = nuevoServicio(pies, "Pedicura", false);
        long durezas = nuevoServicio(pies, "Durezas", false);
        long esmaltado = nuevoServicio(pies, "Esmaltado", false);
        long seMueve = nuevoServicio(manos, "Spa", false);
        // Ordenada al revés: el orden de la categoría ya no sigue a los ids.
        comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + pies + "/servicios/orden",
                json.writeValueAsString(List.of(esmaltado, durezas, pedicura)));

        comoAdmin(HttpMethod.PUT, "/api/admin/servicios/" + seMueve, """
                {"nombre":"Spa","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d}
                """.formatted(pies));

        assertThat(idsDeServiciosDe(pies)).containsExactly(esmaltado, durezas, pedicura, seMueve);
    }

    @Test
    void el_catalogo_sale_por_el_orden_de_las_categorias_y_de_sus_servicios() throws Exception {
        long manos = nuevaCategoria("Manos");
        long pies = nuevaCategoria("Pies");
        long semipermanente = nuevoServicio(manos, "Semipermanente", false);
        long acrilicas = nuevoServicio(manos, "Acrílicas", false);
        long pedicura = nuevoServicio(pies, "Pedicura", false);
        List<Long> categorias = new ArrayList<>(idsDeCategorias());
        categorias.remove(pies);
        categorias.add(categorias.indexOf(manos), pies);
        comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/orden", json.writeValueAsString(categorias));
        comoAdmin(HttpMethod.PUT, "/api/admin/tiposervicios/" + manos + "/servicios/orden",
                json.writeValueAsString(List.of(acrilicas, semipermanente)));

        List<Long> catalogo = ids(json.readTree(http.getForEntity("/api/servicios", String.class).getBody()));

        assertThat(catalogo.stream().filter(List.of(semipermanente, acrilicas, pedicura)::contains))
                .containsExactly(pedicura, acrilicas, semipermanente);
    }

    @Test
    void una_clienta_no_puede_gestionar_las_categorias() {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(datos.clienta("Laura")));

        var r = http.exchange("/api/admin/tiposervicios", HttpMethod.POST,
                new HttpEntity<>("{\"nombre\":\"Cejas\"}", h), String.class);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private long nuevaCategoria(String nombre) throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/tiposervicios", "{\"nombre\":\"%s\"}".formatted(nombre));
        return json.readTree(r.getBody()).path("id").asLong();
    }

    private long nuevoServicio(long categoria, String nombre, boolean oculto) throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/servicios", """
                {"nombre":"%s","precio":20,"duracionEnMinutos":30,"tipoServicioId":%d,"oculto":%b}
                """.formatted(nombre, categoria, oculto));
        return json.readTree(r.getBody()).path("id").asLong();
    }

    private List<Long> idsDeCategorias() throws Exception {
        return ids(json.readTree(http.getForEntity("/api/tiposervicios", String.class).getBody()));
    }

    private List<Long> idsDeServiciosDe(long categoria) throws Exception {
        return ids(json.readTree(http.getForEntity("/api/servicios?tipoServicioId=" + categoria, String.class).getBody()));
    }

    /** Los del panel, también los ocultos. */
    private List<Long> idsDeServiciosAdminDe(long categoria) throws Exception {
        JsonNode todos = json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/servicios", null).getBody());
        return StreamSupport.stream(todos.spliterator(), false)
                .filter(s -> s.at("/tipoServicio/id").asLong() == categoria)
                .map(s -> s.path("id").asLong())
                .toList();
    }

    private static List<Long> ids(JsonNode lista) {
        return StreamSupport.stream(lista.spliterator(), false).map(n -> n.path("id").asLong()).toList();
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
