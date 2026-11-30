package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.security.Key;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Autenticación por HTTP cuando todo va bien: registro, login, /api/users/me y editar mis datos (estado, cuerpo y
 * contenido del token). Los 401/403 están en AutenticacionTest y las validaciones en ValidacionAutenticacionTest.
 *
 * Usan un servidor real (RANDOM_PORT) y no MockMvc: MockMvc no hace la redirección interna a /error de Tomcat,
 * y esa redirección decide qué estado recibe de verdad el frontend.
 * No son @Transactional (el servidor corre en otro hilo): cada test usa un email único.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AuthApiTest {

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired ObjectMapper json;

    @Value("${app.security.jwt.secret-key}") String secreto;
    @Value("${app.security.jwt.expiration}") long duracionToken;

    // ---------- utilidades ----------

    private static String emailUnico() {
        return "ana-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
    }

    private Usuario usuarioGuardado(String email, String password, Role role) {
        return usuarios.save(Usuario.builder().nombre("Ana").apellidos("Pérez").email(email)
                .telefono("600000000").password(passwordEncoder.encode(password)).role(role).build());
    }

    private ResponseEntity<String> post(String url, String cuerpo) {
        return conToken(HttpMethod.POST, url, null, cuerpo);
    }

    private ResponseEntity<String> conToken(HttpMethod metodo, String url, String token, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) h.setBearerAuth(token);
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }

    private String token(String email, long msHastaCaducar, String secretoBase64) {
        Key key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secretoBase64));
        return Jwts.builder().setSubject(email).claim("role", "USER")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + msHastaCaducar))
                .signWith(key, SignatureAlgorithm.HS256).compact();
    }

    private Claims claimsDelToken(ResponseEntity<String> r) throws Exception {
        String token = json.readTree(r.getBody()).get("token").asText();
        Key key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secreto));
        return Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
    }

    // ---------- registro ----------

    @Nested
    class Registro {

        @Test
        void registrarse_crea_una_clienta_y_responde_solo_con_su_token() throws Exception {
            String email = emailUnico();
            var r = post("/api/auth/register", """
                    {"nombre":"Ana","apellidos":"Pérez","email":"%s","telefono":"600000000","password":"secreta1"}
                    """.formatted(email));

            assertThat(r.getStatusCode().value()).isEqualTo(200);
            assertThat(json.readTree(r.getBody()).fieldNames()).toIterable().containsExactly("token");
            Claims c = claimsDelToken(r);
            assertThat(c.getSubject()).isEqualTo(email);
            assertThat(c.get("role")).isEqualTo("USER");
            Usuario guardado = usuarios.findByEmail(email).orElseThrow();
            assertThat(guardado.getRole()).isEqualTo(Role.USER);
            assertThat(guardado.getNombre()).isEqualTo("Ana");
            assertThat(guardado.getApellidos()).isEqualTo("Pérez");
            assertThat(guardado.getTelefono()).isEqualTo("600000000");
            assertThat(passwordEncoder.matches("secreta1", guardado.getPassword())).isTrue();
        }

        @Test
        void registrarse_pidiendo_ser_administradora_crea_una_clienta() {
            String email = emailUnico();
            post("/api/auth/register", """
                    {"nombre":"Ana","apellidos":"Pérez","email":"%s","telefono":"600","password":"x","role":"ADMIN"}
                    """.formatted(email));

            assertThat(usuarios.findByEmail(email).orElseThrow().getRole()).isEqualTo(Role.USER);
        }
    }

    // ---------- login ----------

    @Nested
    class Login {

        @Test
        void iniciar_sesion_responde_un_token_con_el_email_el_rol_y_la_duracion_configurada() throws Exception {
            String email = emailUnico();
            usuarioGuardado(email, "secreta1", Role.ADMIN);
            var r = post("/api/auth/login", """
                    {"email":"%s","password":"secreta1"}
                    """.formatted(email));

            assertThat(r.getStatusCode().value()).isEqualTo(200);
            assertThat(json.readTree(r.getBody()).fieldNames()).toIterable().containsExactly("token");
            Claims c = claimsDelToken(r);
            assertThat(c.getSubject()).isEqualTo(email);
            assertThat(c.get("role")).isEqualTo("ADMIN");
            assertThat(c.getExpiration().getTime() - c.getIssuedAt().getTime()).isEqualTo(duracionToken);
        }
    }

    // ---------- /api/users/me ----------

    @Nested
    class UsuarioActual {

        @Test
        void me_devuelve_los_datos_de_la_usuaria_sin_la_contrasena() throws Exception {
            String email = emailUnico();
            Usuario u = usuarioGuardado(email, "secreta1", Role.USER);
            var r = conToken(HttpMethod.GET, "/api/users/me", token(email, 60_000, secreto), null);

            assertThat(r.getStatusCode().value()).isEqualTo(200);
            assertThat(json.readTree(r.getBody())).isEqualTo(json.readTree("""
                    {"id":%d,"nombre":"Ana","apellidos":"Pérez","email":"%s","telefono":"600000000","role":"USER"}
                    """.formatted(u.getId(), email)));
        }

        @Test
        void editar_mis_datos_cambia_nombre_apellidos_y_telefono_pero_no_el_email_ni_el_rol() throws Exception {
            String email = emailUnico();
            Usuario u = usuarioGuardado(email, "secreta1", Role.USER);
            var r = conToken(HttpMethod.PUT, "/api/users/me", token(email, 60_000, secreto), """
                    {"nombre":"Ana María","apellidos":"López","telefono":"611111111","email":"otro@test.com","role":"ADMIN"}
                    """);

            assertThat(r.getStatusCode().value()).isEqualTo(200);
            assertThat(json.readTree(r.getBody())).isEqualTo(json.readTree("""
                    {"id":%d,"nombre":"Ana María","apellidos":"López","email":"%s","telefono":"611111111","role":"USER"}
                    """.formatted(u.getId(), email)));
            Usuario guardado = usuarios.findByEmail(email).orElseThrow();
            assertThat(guardado.getNombre()).isEqualTo("Ana María");
            assertThat(guardado.getRole()).isEqualTo(Role.USER);
        }
    }
}
