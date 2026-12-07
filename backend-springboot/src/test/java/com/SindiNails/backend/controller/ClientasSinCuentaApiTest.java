package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.EstadoCita;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Clientas sin cuenta (Fase 8): el salón da de alta a quien pide cita por teléfono o en el salón,
 * solo con nombre y teléfono, y guarda notas internas de cada clienta que ella no ve.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class ClientasSinCuentaApiTest {

    private static final String PASSWORD = "secreta1";

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;

    @BeforeEach
    void unaAdministradora() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón").email(emailUnico("admin"))
                .telefono("600000001").password(passwordEncoder.encode(PASSWORD)).role(Role.ADMIN).build());
    }

    // ---------------------------------------------------------------- alta desde el salón

    @Test
    void el_salon_da_de_alta_a_una_clienta_solo_con_nombre_y_telefono() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode creada = json.readTree(r.getBody());
        assertThat(creada.path("nombre").asText()).isEqualTo("Rocío");
        assertThat(creada.path("telefono").asText()).isEqualTo("611222333");
        assertThat(creada.path("email").isNull()).isTrue();
        assertThat(creada.path("tieneCuenta").asBoolean()).isFalse();
        Usuario guardada = usuarios.findById(creada.path("id").asLong()).orElseThrow();
        assertThat(guardada.getRole()).isEqualTo(Role.USER);
        assertThat(guardada.getPassword()).isNull();
        assertThat(guardada.getEmail()).isNull();
    }

    @Test
    void el_alta_nunca_crea_una_administradora() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333","role":"ADMIN"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long id = json.readTree(r.getBody()).path("id").asLong();
        assertThat(usuarios.findById(id).orElseThrow().getRole()).isEqualTo(Role.USER);
    }

    @Test
    void el_alta_sin_nombre_ni_telefono_responde_400() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":" ","telefono":""}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El nombre es obligatorio. El teléfono es obligatorio.");
    }

    @Test
    void el_alta_con_un_email_no_valido_responde_400() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333","email":"no-es-un-email"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El email no es válido.");
    }

    @Test
    void el_alta_con_el_email_de_otra_clienta_responde_409() throws Exception {
        Usuario ana = clientaConCuenta("Ana");

        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333","email":"%s"}
                """.formatted(ana.getEmail()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("El email ya está en uso.");
    }

    /** Sin email no hay nada que pueda repetirse: un email vacío cuenta como ninguno. */
    @Test
    void varias_clientas_sin_email_no_chocan_entre_si() throws Exception {
        var primera = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333"}
                """);
        var segunda = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Pilar","telefono":"622333444","email":" "}
                """);

        assertThat(primera.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(segunda.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long id = json.readTree(segunda.getBody()).path("id").asLong();
        assertThat(usuarios.findById(id).orElseThrow().getEmail()).isNull();

        var editar = comoAdmin(HttpMethod.PUT, "/api/admin/clientes/" + id, """
                {"nombre":"Pilar","telefono":"622333445"}
                """);
        assertThat(editar.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void el_listado_dice_que_clientas_tienen_cuenta() throws Exception {
        Usuario ana = clientaConCuenta("Ana");
        Usuario rocio = clientaSinCuenta("Rocío", emailUnico("rocio"));

        JsonNode lista = json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/clientes", null).getBody());

        assertThat(enLaLista(lista, ana).path("tieneCuenta").asBoolean()).isTrue();
        assertThat(enLaLista(lista, rocio).path("tieneCuenta").asBoolean()).isFalse();
        assertThat(enLaLista(lista, rocio).has("password")).isFalse();
    }

    @Test
    void el_salon_puede_dar_cita_a_una_clienta_sin_cuenta() throws Exception {
        Usuario rocio = clientaSinCuenta("Rocío", null);
        var sindi = datos.trabajadora("Sindi");
        var servicio = datos.servicio("Semipermanente", 60);
        var dia = LocalDateTime.now().plusDays(3).toLocalDate();
        datos.turno(sindi, dia, "09:00", "14:00");

        var r = comoAdmin(HttpMethod.POST, "/api/admin/citas", """
                {"idCliente":%d,"idTrabajador":%d,"idServicio":%d,"fechaHoraInicio":"%sT10:00:00"}
                """.formatted(rocio.getId(), sindi.getId(), servicio.getId(), dia));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(json.readTree(r.getBody()).path("cliente").path("nombre").asText()).isEqualTo("Rocío");
    }

    // ---------------------------------------------------------------- sin cuenta no se entra

    @Test
    void una_clienta_sin_cuenta_con_email_no_puede_iniciar_sesion() {
        Usuario rocio = clientaSinCuenta("Rocío", emailUnico("rocio"));

        var r = login(rocio.getEmail(), "cualquiera");

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    // ---------------------------------------------------------------- después se registra en la web

    @Test
    void si_se_registra_con_el_email_de_su_ficha_la_completa_y_conserva_su_historial() throws Exception {
        String email = emailUnico("rocio");
        Usuario rocio = clientaSinCuenta("Rocío", email);
        var cita = datos.cita(rocio, datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 60),
                LocalDateTime.of(2020, 3, 2, 10, 0), EstadoCita.COMPLETADA);

        var registro = registrar("Rocío", "Martín", email, "699888777");

        assertThat(registro.getStatusCode().is2xxSuccessful()).isTrue();
        Usuario completada = usuarios.findByEmail(email).orElseThrow();
        assertThat(completada.getId()).isEqualTo(rocio.getId());
        assertThat(completada.getApellidos()).isEqualTo("Martín");
        assertThat(completada.getTelefono()).isEqualTo("699888777");
        assertThat(completada.getRole()).isEqualTo(Role.USER);
        assertThat(login(email, PASSWORD).getStatusCode()).isEqualTo(HttpStatus.OK);

        String token = json.readTree(registro.getBody()).path("token").asText();
        JsonNode misCitas = json.readTree(conToken(token, HttpMethod.GET, "/api/citas/mis-citas", null).getBody());
        assertThat(StreamSupport.stream(misCitas.spliterator(), false))
                .anyMatch(n -> n.path("id").asLong() == cita.getId());
    }

    @Test
    void registrarse_con_el_email_de_una_cuenta_que_ya_tiene_contrasena_sigue_respondiendo_409() throws Exception {
        Usuario ana = clientaConCuenta("Ana");

        var r = registrar("Otra", "Persona", ana.getEmail(), "600000002");

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("El email ya está en uso.");
        assertThat(passwordEncoder.matches(PASSWORD,
                usuarios.findById(ana.getId()).orElseThrow().getPassword())).isTrue();
    }

    // ---------------------------------------------------------------- editar

    @Test
    void a_una_clienta_sin_cuenta_se_le_puede_quitar_el_email_y_los_apellidos() throws Exception {
        Usuario rocio = clientaSinCuenta("Rocío", emailUnico("rocio"));

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/clientes/" + rocio.getId(), """
                {"nombre":"Rocío","apellidos":"","email":"","telefono":"611222333"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        Usuario guardada = usuarios.findById(rocio.getId()).orElseThrow();
        assertThat(guardada.getEmail()).isNull();
        assertThat(guardada.getApellidos()).isNull();
    }

    /** El email es con lo que entra en la web. */
    @Test
    void a_una_clienta_con_cuenta_no_se_le_puede_quitar_el_email() throws Exception {
        Usuario ana = clientaConCuenta("Ana");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/clientes/" + ana.getId(), """
                {"nombre":"Ana","apellidos":"Pérez","email":"","telefono":"611222333"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("Una clienta con cuenta necesita su email para entrar en la web.");
        assertThat(usuarios.findById(ana.getId()).orElseThrow().getEmail()).isEqualTo(ana.getEmail());
    }

    // ---------------------------------------------------------------- notas internas

    @Test
    void el_salon_guarda_notas_de_una_clienta_y_las_ve_en_el_listado() throws Exception {
        Usuario ana = clientaConCuenta("Ana");

        var r = comoAdmin(HttpMethod.PUT, "/api/admin/clientes/" + ana.getId(), """
                {"nombre":"Ana","apellidos":"Pérez","email":"%s","telefono":"600000000",
                 "notas":"Alérgica al látex. Prefiere tonos nude."}
                """.formatted(ana.getEmail()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody()).path("notas").asText()).isEqualTo("Alérgica al látex. Prefiere tonos nude.");
        JsonNode lista = json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/clientes", null).getBody());
        assertThat(enLaLista(lista, ana).path("notas").asText()).isEqualTo("Alérgica al látex. Prefiere tonos nude.");
    }

    @Test
    void la_clienta_no_ve_sus_notas_internas() throws Exception {
        Usuario ana = clientaConCuenta("Ana");
        ana.setNotas("Llega siempre tarde.");
        usuarios.save(ana);

        var r = conToken(jwtService.generateToken(ana), HttpMethod.GET, "/api/users/me", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody()).doesNotContain("Llega siempre tarde");
        assertThat(json.readTree(r.getBody()).has("notas")).isFalse();
    }

    @Test
    void las_notas_no_pasan_de_2000_caracteres() throws Exception {
        var r = comoAdmin(HttpMethod.POST, "/api/admin/clientes", """
                {"nombre":"Rocío","telefono":"611222333","notas":"%s"}
                """.formatted("a".repeat(2001)));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("Las notas no pueden pasar de 2000 caracteres.");
    }

    // ---------------------------------------------------------------- utilidades

    private static String emailUnico(String nombre) {
        return nombre + "-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
    }

    private Usuario clientaConCuenta(String nombre) {
        return usuarios.save(Usuario.builder().nombre(nombre).apellidos("Pérez").email(emailUnico(nombre.toLowerCase()))
                .telefono("600000000").password(passwordEncoder.encode(PASSWORD)).role(Role.USER).build());
    }

    private Usuario clientaSinCuenta(String nombre, String email) {
        return usuarios.save(Usuario.builder().nombre(nombre).email(email).telefono("611222333")
                .role(Role.USER).build());
    }

    private JsonNode enLaLista(JsonNode lista, Usuario u) {
        return StreamSupport.stream(lista.spliterator(), false)
                .filter(n -> n.path("id").asLong() == u.getId()).findFirst().orElseThrow();
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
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

    private ResponseEntity<String> sinToken(String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        return http.exchange(url, HttpMethod.POST, new HttpEntity<>(cuerpo, h), String.class);
    }

    private ResponseEntity<String> login(String email, String password) {
        return sinToken("/api/auth/login", """
                {"email":"%s","password":"%s"}
                """.formatted(email, password));
    }

    private ResponseEntity<String> registrar(String nombre, String apellidos, String email, String telefono) {
        return sinToken("/api/auth/register", """
                {"nombre":"%s","apellidos":"%s","email":"%s","telefono":"%s","password":"%s"}
                """.formatted(nombre, apellidos, email, telefono, PASSWORD));
    }
}
