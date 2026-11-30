package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.EstadoCita;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Los errores que el servicio explica con un mensaje llegan al cliente con su estado HTTP
 * y el cuerpo {"message": "..."}, que el frontend muestra tal cual:
 * una regla del salón incumplida → 409; datos de la petición no válidos → 400; algo que no existe → 404.
 *
 * Servidor real (RANDOM_PORT): el estado que recibe el cliente depende también de la redirección a /error.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class ErroresApiTest {

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwtService;
    @Autowired ObjectMapper json;

    private Usuario usuario(Role role) {
        return usuarios.save(Usuario.builder().nombre("Ana").apellidos("Pérez")
                .email("ana-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password(passwordEncoder.encode("secreta1")).role(role).build());
    }

    private ResponseEntity<String> peticion(HttpMethod metodo, String url, Usuario usuario, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (usuario != null) h.setBearerAuth(jwtService.generateToken(usuario));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText(null);
    }

    @Test
    void registrarse_con_un_email_en_uso_responde_409_con_el_mensaje() throws Exception {
        Usuario existente = usuario(Role.USER);

        var r = peticion(HttpMethod.POST, "/api/auth/register", null, """
                {"nombre":"Otra","apellidos":"Pérez","email":"%s","telefono":"600","password":"otra"}
                """.formatted(existente.getEmail()));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("El email ya está en uso.");
    }

    @Test
    void cancelar_una_cita_ya_cancelada_responde_409_con_el_mensaje() throws Exception {
        Usuario clienta = usuario(Role.USER);
        var cita = datos.cita(clienta, datos.trabajadora("Sindi"), datos.servicio("Manicura", 60),
                LocalDateTime.now().plusDays(3), EstadoCita.CANCELADA);

        var r = peticion(HttpMethod.PATCH, "/api/citas/" + cita.getId() + "/cancelar", clienta, null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("La cita ya está cancelada.");
    }

    @Test
    void cancelar_la_cita_de_otra_clienta_responde_404_igual_que_una_cita_que_no_existe() {
        var cita = datos.cita(usuario(Role.USER), datos.trabajadora("Sindi"), datos.servicio("Manicura", 60),
                LocalDateTime.now().plusDays(3), EstadoCita.CONFIRMADA);
        Usuario otra = usuario(Role.USER);

        var deOtra = peticion(HttpMethod.PATCH, "/api/citas/" + cita.getId() + "/cancelar", otra, null);
        var inexistente = peticion(HttpMethod.PATCH, "/api/citas/999999999/cancelar", otra, null);

        assertThat(deOtra.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void un_bloqueo_de_trabajadora_sin_trabajadora_responde_400_con_el_mensaje() throws Exception {
        var r = peticion(HttpMethod.POST, "/api/admin/bloqueos", usuario(Role.ADMIN), """
                {"fechaHoraInicio":"2030-01-10T10:00:00","fechaHoraFin":"2030-01-10T12:00:00",
                 "motivo":"Médico","tipo":"TRABAJADOR"}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("El ID del trabajador es obligatorio para bloqueos de tipo TRABAJADOR.");
    }

    @Test
    void un_campo_que_no_pasa_la_validacion_responde_400_con_su_mensaje() throws Exception {
        var r = peticion(HttpMethod.POST, "/api/admin/servicios", usuario(Role.ADMIN), """
                {"nombre":"Manicura","precio":20,"duracionEnMinutos":0,"tipoServicioId":1}
                """);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La duración debe ser de al menos 1 minuto.");
    }

    @Test
    void con_varios_campos_no_validos_el_mensaje_los_reune_ordenados_por_campo() throws Exception {
        var r = peticion(HttpMethod.POST, "/api/admin/servicios", usuario(Role.ADMIN), "{}");

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La duración no puede ser nula. El nombre no puede estar vacío. "
                + "El precio no puede ser nulo. El ID del tipo de servicio no puede ser nulo.");
    }

    // ---------------------------------------------------------------- 404 y parámetros (Fase 3, paso 3.8)

    @Test
    void lo_que_no_existe_responde_404_con_el_mensaje() throws Exception {
        Usuario admin = usuario(Role.ADMIN);

        var clienta = peticion(HttpMethod.DELETE, "/api/admin/clientes/99999999", admin, null);
        var trabajadora = peticion(HttpMethod.GET,
                "/api/citas/disponibilidad?trabajadorId=99999999&servicioId=1&fecha=2030-02-04", null, null);

        assertThat(clienta.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(clienta)).isEqualTo("Clienta no encontrada con id: 99999999");
        assertThat(trabajadora.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(trabajadora)).isEqualTo("Trabajador no encontrado con id: 99999999");
    }

    @Test
    void cancelar_la_cita_de_otra_clienta_da_el_mismo_404_que_una_cita_que_no_existe() throws Exception {
        Usuario laura = usuario(Role.USER);
        Usuario marta = usuario(Role.USER);
        var cita = datos.cita(marta, datos.trabajadora("Sindi"), datos.servicio("Semipermanente", 60),
                LocalDateTime.of(2030, 2, 4, 10, 0), EstadoCita.CONFIRMADA);

        var deOtra = peticion(HttpMethod.PATCH, "/api/citas/" + cita.getId() + "/cancelar", laura, null);
        var inexistente = peticion(HttpMethod.PATCH, "/api/citas/99999999/cancelar", laura, null);

        assertThat(deOtra.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(deOtra)).isEqualTo("Cita no encontrada con id: " + cita.getId());
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(inexistente)).isEqualTo("Cita no encontrada con id: 99999999");
    }

    @Test
    void un_parametro_que_falta_responde_400_diciendo_cual() throws Exception {
        var r = peticion(HttpMethod.GET, "/api/citas/disponibilidad?trabajadorId=1&fecha=2030-02-04", null, null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("Falta el parámetro servicioId.");
    }

    @Test
    void un_parametro_mal_escrito_responde_400_diciendo_cual() throws Exception {
        var fecha = peticion(HttpMethod.GET,
                "/api/citas/disponibilidad?trabajadorId=1&servicioId=1&fecha=04-02-2030", null, null);
        var numero = peticion(HttpMethod.GET,
                "/api/citas/dias-no-disponibles?trabajadorId=uno&servicioId=1&anio=2030&mes=2", null, null);

        assertThat(fecha.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(fecha)).isEqualTo("El parámetro fecha no tiene un formato válido.");
        assertThat(numero.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(numero)).isEqualTo("El parámetro trabajadorId no tiene un formato válido.");
    }

    @Test
    void un_mes_que_no_existe_responde_400_con_el_mensaje() throws Exception {
        Usuario nadie = null;
        for (int mes : new int[]{0, 13}) {
            var r = peticion(HttpMethod.GET,
                    "/api/citas/dias-no-disponibles?trabajadorId=1&servicioId=1&anio=2030&mes=" + mes, nadie, null);

            assertThat(r.getStatusCode()).as("mes " + mes).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(mensaje(r)).isEqualTo("El mes debe estar entre 1 y 12.");
        }
    }

    @Test
    void enero_y_diciembre_son_meses_validos() {
        var sindi = datos.trabajadora("Sindi");
        var servicio = datos.servicio("Semipermanente", 60);
        for (int mes : new int[]{1, 12}) {
            var r = peticion(HttpMethod.GET, "/api/citas/dias-no-disponibles?trabajadorId=" + sindi.getId()
                    + "&servicioId=" + servicio.getId() + "&anio=2030&mes=" + mes, null, null);

            assertThat(r.getStatusCode()).as("mes " + mes).isEqualTo(HttpStatus.OK);
        }
    }

    @Test
    void un_anio_fuera_de_rango_responde_400_con_el_mensaje() throws Exception {
        for (int anio : new int[]{-5, 0, 9_999, 1_000_000_000}) {
            var r = peticion(HttpMethod.GET,
                    "/api/citas/dias-no-disponibles?trabajadorId=1&servicioId=1&mes=2&anio=" + anio, null, null);

            assertThat(r.getStatusCode()).as("año " + anio).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(mensaje(r)).isEqualTo("El año debe estar entre 1 y 9998.");
        }
    }

    /** Por lo mismo que en los días no disponibles: el fin del 9999-12-31 ya es 10000, que MySQL no admite. */
    @Test
    void pedir_huecos_o_reservar_en_el_anio_9999_responde_400_con_el_mensaje() throws Exception {
        var sindi = datos.trabajadora("Sindi");
        var servicio = datos.servicio("Semipermanente", 60);
        datos.turno(sindi, java.time.LocalDate.of(9999, 12, 31), "10:00", "14:00");

        var huecos = peticion(HttpMethod.GET, "/api/citas/disponibilidad?trabajadorId=" + sindi.getId()
                + "&servicioId=" + servicio.getId() + "&fecha=9999-12-31", null, null);
        var reserva = peticion(HttpMethod.POST, "/api/citas", usuario(Role.USER), """
                {"idServicio":%d,"idTrabajador":%d,"fechaHoraInicio":"9999-12-31T10:00:00"}
                """.formatted(servicio.getId(), sindi.getId()));

        for (var r : java.util.List.of(huecos, reserva)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(mensaje(r)).isEqualTo("El año debe estar entre 1 y 9998.");
        }
    }

    @Test
    void pedir_huecos_el_ultimo_dia_de_9998_es_valido() {
        var sindi = datos.trabajadora("Sindi");
        var servicio = datos.servicio("Semipermanente", 60);

        var r = peticion(HttpMethod.GET, "/api/citas/disponibilidad?trabajadorId=" + sindi.getId()
                + "&servicioId=" + servicio.getId() + "&fecha=9998-12-31", null, null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void los_anios_1_y_9998_son_validos() {
        var sindi = datos.trabajadora("Sindi");
        var servicio = datos.servicio("Semipermanente", 60);
        for (String anioYMes : new String[]{"anio=1&mes=1", "anio=9998&mes=12"}) {
            var r = peticion(HttpMethod.GET, "/api/citas/dias-no-disponibles?trabajadorId=" + sindi.getId()
                    + "&servicioId=" + servicio.getId() + "&" + anioYMes, null, null);

            assertThat(r.getStatusCode()).as(anioYMes).isEqualTo(HttpStatus.OK);
        }
    }
}
