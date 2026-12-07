package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.ServicioLocal;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Las horas libres para mover una cita (GET /api/admin/citas/{id}/horas-libres): las de la reserva, pero sin
 * contar la propia cita, que no se solapa consigo misma (como al guardar el cambio). Así se puede retrasar
 * 15 minutos.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class HorasParaMoverApiTest {

    private static final LocalDate DIA = LocalDate.of(2033, 4, 4);

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario laura;
    private Trabajador sindi;
    private ServicioLocal semipermanente;
    private Cita deLaura;

    /** Sindi trabaja de 10:00 a 14:00; Laura tiene cita de 10:00 a 10:45 y Ana, de 12:00 a 12:45. */
    @BeforeEach
    void unaMananaConDosCitas() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password(passwordEncoder.encode("secreta1")).role(Role.ADMIN).build());
        laura = datos.clienta("Laura");
        sindi = datos.trabajadora("Sindi");
        semipermanente = datos.servicio("Semipermanente", 45);
        datos.turno(sindi, DIA, "10:00", "14:00");
        deLaura = datos.cita(laura, sindi, semipermanente, DIA.atTime(10, 0), EstadoCita.CONFIRMADA);
        datos.cita(datos.clienta("Ana"), sindi, semipermanente, DIA.atTime(12, 0), EstadoCita.CONFIRMADA);
    }

    @Test
    void ofrece_las_horas_que_pisan_la_propia_cita_pero_no_las_que_pisan_otras() throws Exception {
        var r = horasParaMover(deLaura.getId(), admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(lista(r)).containsExactly("10:00", "10:15", "10:30", "10:45", "11:00", "11:15", "12:45", "13:00",
                "13:15");
    }

    /** La reserva de las clientas sigue contando la cita como ocupada. */
    @Test
    void las_horas_de_la_reserva_no_cambian() throws Exception {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(laura));

        var r = http.exchange("/api/citas/disponibilidad?trabajadorId=" + sindi.getId() + "&servicioId="
                + semipermanente.getId() + "&fecha=" + DIA, HttpMethod.GET, new HttpEntity<>(null, h), String.class);

        assertThat(lista(r)).containsExactly("10:45", "11:00", "11:15", "12:45", "13:00", "13:15");
    }

    @Test
    void con_una_cita_que_no_existe_responde_404() throws Exception {
        var r = horasParaMover(99999999L, admin);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(json.readTree(r.getBody()).path("message").asText()).isEqualTo("Cita no encontrada con id: 99999999");
    }

    @Test
    void una_clienta_no_puede_usarlo() {
        assertThat(horasParaMover(deLaura.getId(), laura).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    private ResponseEntity<String> horasParaMover(Long citaId, Usuario quien) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange("/api/admin/citas/" + citaId + "/horas-libres?trabajadorId=" + sindi.getId()
                + "&servicioId=" + semipermanente.getId() + "&fecha=" + DIA, HttpMethod.GET,
                new HttpEntity<>(null, h), String.class);
    }

    private List<String> lista(ResponseEntity<String> r) throws Exception {
        return List.of(json.readValue(r.getBody(), String[].class));
    }
}
