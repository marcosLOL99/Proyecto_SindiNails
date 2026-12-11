package com.SindiNails.backend.security;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Publicada, la web va detrás de un proxy con HTTPS (Cloudflare Tunnel o el del servidor) que entrega
 * la petición por http a nginx y este al backend, con X-Forwarded-Proto: https. El navegador manda
 * Origin: https://… (en los POST, también en el mismo origen): si el backend no atiende a esa cabecera,
 * cree que la petición viene de otra web y la rechaza con 403 «Invalid CORS request».
 *
 * Servidor real (RANDOM_PORT): el proxy se nota en Tomcat, antes de llegar a Spring. Las peticiones
 * del test salen de 127.0.0.1, que es un proxy de confianza (red interna, como nginx en docker).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class DetrasDeUnProxyTest {

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;

    private String clienta() {
        String email = "proxy-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        usuarios.save(Usuario.builder().nombre("Ana").apellidos("Pérez").email(email)
                .telefono("600000000").password(passwordEncoder.encode("secreta1")).role(Role.USER).build());
        return email;
    }

    private HttpStatusCode loginDesde(String origin, String protocoloDelProxy) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setOrigin(origin);
        if (protocoloDelProxy != null) h.set("X-Forwarded-Proto", protocoloDelProxy);
        String cuerpo = """
                {"email":"%s","password":"secreta1"}
                """.formatted(clienta());
        return http.exchange("/api/auth/login", HttpMethod.POST, new HttpEntity<>(cuerpo, h), String.class)
                .getStatusCode();
    }

    @Test
    void desde_la_misma_web_con_https_por_delante_se_entra() {
        assertThat(loginDesde("https://localhost", "https")).isEqualTo(HttpStatus.OK);
    }

    @Test
    void desde_otra_web_sigue_rechazada_aunque_venga_por_el_proxy() {
        assertThat(loginDesde("https://otra-web.example", "https")).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void sin_la_cabecera_del_proxy_https_no_es_la_misma_web() {
        assertThat(loginDesde("https://localhost", null)).isEqualTo(HttpStatus.FORBIDDEN);
    }
}
