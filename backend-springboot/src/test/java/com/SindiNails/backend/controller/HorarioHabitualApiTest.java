package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
import com.SindiNails.backend.service.HorarioService;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * El horario habitual de cada trabajadora (Fase 9): genera sus turnos desde hoy hasta 8 semanas por delante. Los
 * días cambiados a mano se respetan hasta que se vuelve al horario habitual. Nada se guarda si deja fuera una cita.
 *
 * "Hoy" es el martes 15/01/2030 a las 10:00 (RelojFijo): la ventana va del 15/01 al 11/03/2030, los dos incluidos.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class, RelojFijo.class})
class HorarioHabitualApiTest {

    private static final LocalDate HOY = RelojFijo.AHORA.toLocalDate();
    private static final LocalDate ULTIMO_DIA = LocalDate.of(2030, 3, 11);

    /** De lunes a viernes, de 10 a 14 y de 16 a 20; el sábado, de 10 a 14. */
    private static final String HORARIO_PARTIDO = horario(
            "MONDAY 10:00 14:00", "MONDAY 16:00 20:00", "TUESDAY 10:00 14:00", "TUESDAY 16:00 20:00",
            "WEDNESDAY 10:00 14:00", "WEDNESDAY 16:00 20:00", "THURSDAY 10:00 14:00", "THURSDAY 16:00 20:00",
            "FRIDAY 10:00 14:00", "FRIDAY 16:00 20:00", "SATURDAY 10:00 14:00");

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired JwtService jwtService;
    @Autowired ObjectMapper json;
    @Autowired HorarioService horarioService;
    @Autowired JdbcTemplate jdbc;

    private Usuario admin;
    private Trabajador sindi;

    @BeforeEach
    void unaAdministradoraYUnaTrabajadora() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
        sindi = datos.trabajadora("Sindi");
    }

    /** "MONDAY 10:00 14:00" → un tramo del horario. */
    private static String horario(String... tramos) {
        List<String> json = new ArrayList<>();
        for (String tramo : tramos) {
            String[] p = tramo.split(" ");
            json.add("{\"dia\":\"%s\",\"horaInicio\":\"%s\",\"horaFin\":\"%s\"}".formatted(p[0], p[1], p[2]));
        }
        return "{\"tramos\":[" + String.join(",", json) + "]}";
    }

    /** "12:00 15:00" → un tramo de un día. */
    private static String dia(String... tramos) {
        List<String> json = new ArrayList<>();
        for (String tramo : tramos) {
            String[] p = tramo.split(" ");
            json.add("{\"horaInicio\":\"%s\",\"horaFin\":\"%s\"}".formatted(p[0], p[1]));
        }
        return "{\"tramos\":[" + String.join(",", json) + "]}";
    }

    private ResponseEntity<String> comoAdmin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }

    private String mensaje(ResponseEntity<String> r) throws Exception {
        return json.readTree(r.getBody()).path("message").asText();
    }

    private ResponseEntity<String> guardarHorario(String horario) {
        return comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId() + "/horario", horario);
    }

    /** Los días del 15/01 al 11/03 (y uno más, para ver que no hay nada después): fecha → "10:00-14:00 16:00-20:00". */
    private Map<LocalDate, String> turnosPorDia() throws Exception {
        Map<LocalDate, String> porDia = new LinkedHashMap<>();
        for (JsonNode d : json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/%d/dias?desde=%s&hasta=%s"
                .formatted(sindi.getId(), HOY, ULTIMO_DIA.plusDays(1)), null).getBody())) {
            List<String> tramos = new ArrayList<>();
            d.path("tramos").forEach(t -> tramos.add(t.path("horaInicio").asText().substring(0, 5) + "-"
                    + t.path("horaFin").asText().substring(0, 5)));
            porDia.put(LocalDate.parse(d.path("fecha").asText()),
                    String.join(" ", tramos) + (d.path("cambiado").asBoolean() ? " (a mano)" : ""));
        }
        return porDia;
    }

    @Test
    void guardar_el_horario_crea_los_turnos_desde_hoy_hasta_8_semanas_por_delante() throws Exception {
        var r = guardarHorario(HORARIO_PARTIDO);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<LocalDate, String> turnos = turnosPorDia();
        assertThat(turnos.get(HOY)).isEqualTo("10:00-14:00 16:00-20:00");               // martes
        assertThat(turnos.get(LocalDate.of(2030, 1, 19))).isEqualTo("10:00-14:00");      // sábado
        assertThat(turnos.get(LocalDate.of(2030, 1, 20))).isEmpty();                     // domingo
        assertThat(turnos.get(ULTIMO_DIA)).isEqualTo("10:00-14:00 16:00-20:00");         // lunes 11/03
        assertThat(turnos.get(ULTIMO_DIA.plusDays(1))).isEmpty();                        // fuera de la ventana
        assertThat(turnos).hasSize(57);
    }

    @Test
    void el_horario_se_lee_ordenado_por_dia_y_hora() throws Exception {
        guardarHorario(horario("SATURDAY 10:00 14:00", "MONDAY 16:00 20:00", "MONDAY 10:00 14:00"));

        var r = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/" + sindi.getId() + "/horario", null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json.readTree(r.getBody())).isEqualTo(json.readTree("""
                {"tramos":[{"dia":"MONDAY","horaInicio":"10:00:00","horaFin":"14:00:00"},
                           {"dia":"MONDAY","horaInicio":"16:00:00","horaFin":"20:00:00"},
                           {"dia":"SATURDAY","horaInicio":"10:00:00","horaFin":"14:00:00"}]}"""));
    }

    @Test
    void un_tramo_que_no_acaba_despues_de_empezar_o_que_pisa_otro_del_mismo_dia_responde_400() throws Exception {
        var alReves = guardarHorario(horario("MONDAY 14:00 10:00"));
        var solapados = guardarHorario(horario("MONDAY 10:00 14:00", "MONDAY 13:00 18:00"));
        var sinHora = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/" + sindi.getId() + "/horario",
                "{\"tramos\":[{\"dia\":\"MONDAY\",\"horaInicio\":\"10:00\"}]}");
        var contiguos = guardarHorario(horario("MONDAY 10:00 14:00", "MONDAY 14:00 18:00"));

        assertThat(alReves.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(alReves)).isEqualTo("Cada tramo tiene que acabar después de empezar.");
        assertThat(solapados.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(solapados)).isEqualTo("Dos tramos del mismo día no pueden solaparse.");
        assertThat(sinHora.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(sinHora)).isEqualTo("Falta la hora de fin.");
        assertThat(contiguos.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void cambiar_el_horario_rehace_los_dias_salvo_los_cambiados_a_mano() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        var aMano = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/%d/dias/2030-01-17".formatted(sindi.getId()),
                dia("12:00 15:00"));

        guardarHorario(horario("THURSDAY 09:00 17:00", "FRIDAY 09:00 17:00"));

        assertThat(aMano.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<LocalDate, String> turnos = turnosPorDia();
        assertThat(turnos.get(LocalDate.of(2030, 1, 17))).isEqualTo("12:00-15:00 (a mano)");
        assertThat(turnos.get(LocalDate.of(2030, 1, 18))).isEqualTo("09:00-17:00");
        assertThat(turnos.get(LocalDate.of(2030, 1, 24))).isEqualTo("09:00-17:00");
        assertThat(turnos.get(HOY)).isEmpty();
    }

    @Test
    void un_dia_se_puede_dejar_libre_a_mano_y_volver_despues_al_horario_habitual() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        String url = "/api/admin/trabajadores/%d/dias/2030-01-17".formatted(sindi.getId());

        comoAdmin(HttpMethod.PUT, url, dia());
        horarioService.completarTurnos();
        assertThat(turnosPorDia().get(LocalDate.of(2030, 1, 17))).isEqualTo(" (a mano)");

        var vuelta = comoAdmin(HttpMethod.DELETE, url, null);

        assertThat(vuelta.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(turnosPorDia().get(LocalDate.of(2030, 1, 17))).isEqualTo("10:00-14:00 16:00-20:00");
    }

    @Test
    void los_tramos_de_un_dia_a_mano_se_validan_como_los_del_horario() throws Exception {
        String url = "/api/admin/trabajadores/%d/dias/2030-01-17".formatted(sindi.getId());

        var solapados = comoAdmin(HttpMethod.PUT, url, dia("10:00 14:00", "13:00 18:00"));
        var alReves = comoAdmin(HttpMethod.PUT, url, dia("14:00 10:00"));

        assertThat(solapados.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(solapados)).isEqualTo("Dos tramos del mismo día no pueden solaparse.");
        assertThat(alReves.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void no_se_cambia_el_horario_si_deja_fuera_una_cita_y_dice_cuales() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        var servicio = datos.servicio("Manicura", 60);
        var laura = datos.clienta("Laura");
        datos.cita(laura, sindi, servicio, LocalDateTime.of(2030, 1, 22, 18, 0), EstadoCita.CONFIRMADA);
        datos.cita(laura, sindi, servicio, LocalDateTime.of(2030, 1, 29, 17, 0), EstadoCita.CONFIRMADA);
        // No cuentan: una cancelada y una que ya ha pasado (hoy a las 8).
        datos.cita(laura, sindi, servicio, LocalDateTime.of(2030, 1, 23, 18, 0), EstadoCita.CANCELADA);
        datos.cita(laura, sindi, servicio, LocalDateTime.of(2030, 1, 15, 8, 0), EstadoCita.CONFIRMADA);

        var r = guardarHorario(horario("TUESDAY 10:00 14:00", "WEDNESDAY 10:00 14:00"));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(r)).isEqualTo("Hay citas que quedarían fuera del horario: el 22/01 a las 18:00 y el 29/01 a las "
                + "17:00. Muévelas o cancélalas antes.");
        assertThat(turnosPorDia().get(LocalDate.of(2030, 1, 22))).isEqualTo("10:00-14:00 16:00-20:00");
        assertThat(json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/" + sindi.getId() + "/horario", null)
                .getBody()).path("tramos")).hasSize(11);
    }

    @Test
    void no_se_cambia_un_dia_a_mano_si_deja_fuera_una_cita_ni_se_vuelve_al_habitual() throws Exception {
        var servicio = datos.servicio("Manicura", 60);
        String url = "/api/admin/trabajadores/%d/dias/2030-01-17".formatted(sindi.getId());
        comoAdmin(HttpMethod.PUT, url, dia("09:00 13:00"));
        datos.cita(datos.clienta("Laura"), sindi, servicio, LocalDateTime.of(2030, 1, 17, 9, 0), EstadoCita.CONFIRMADA);

        var libre = comoAdmin(HttpMethod.PUT, url, dia());
        var habitual = comoAdmin(HttpMethod.DELETE, url, null); // sin horario habitual: el día quedaría libre

        assertThat(libre.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(mensaje(libre)).isEqualTo("Hay citas que quedarían fuera del horario: el 17/01 a las 09:00. "
                + "Muévelas o cancélalas antes.");
        assertThat(habitual.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(turnosPorDia().get(LocalDate.of(2030, 1, 17))).isEqualTo("09:00-13:00 (a mano)");
    }

    /** La tarea diaria: completa la ventana de 8 semanas de quien tiene horario, sin tocar los días a mano. */
    @Test
    void completar_los_turnos_rellena_la_ventana_sin_duplicar_ni_tocar_los_dias_a_mano() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/%d/dias/2030-01-17".formatted(sindi.getId()), dia("12:00 15:00"));
        // Como si la ventana se hubiera quedado corta: faltan los turnos de las dos últimas semanas.
        jdbc.update("DELETE FROM turnos WHERE trabajador_id = ? AND fecha > ?", sindi.getId(), LocalDate.of(2030, 2, 25));

        horarioService.completarTurnos();
        horarioService.completarTurnos();

        Map<LocalDate, String> turnos = turnosPorDia();
        assertThat(turnos.get(ULTIMO_DIA)).isEqualTo("10:00-14:00 16:00-20:00");
        assertThat(turnos.get(LocalDate.of(2030, 3, 9))).isEqualTo("10:00-14:00");
        assertThat(turnos.get(LocalDate.of(2030, 1, 17))).isEqualTo("12:00-15:00 (a mano)");
        assertThat(turnos.get(ULTIMO_DIA.plusDays(1))).isEmpty();
    }

    @Test
    void los_dias_se_piden_como_mucho_de_62_en_62_y_de_una_trabajadora_que_exista() throws Exception {
        var largo = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/%d/dias?desde=2030-01-01&hasta=2030-03-04"
                .formatted(sindi.getId()), null);
        var nadie = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/999999/horario", horario());

        assertThat(largo.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(largo)).isEqualTo("Como mucho 62 días.");
        assertThat(nadie.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(mensaje(nadie)).isEqualTo("Trabajador no encontrado con id: 999999");
    }

    @Test
    void los_dias_se_piden_con_la_fecha_final_no_anterior_a_la_inicial() throws Exception {
        var r = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/%d/dias?desde=2030-01-20&hasta=2030-01-10"
                .formatted(sindi.getId()), null);

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(mensaje(r)).isEqualTo("La fecha final no puede ser anterior a la inicial.");
    }

    /** Las consultas de un día llegan al comienzo del siguiente, y MySQL no admite el año 10000. */
    @Test
    void un_dia_del_anio_9999_responde_400() throws Exception {
        String url = "/api/admin/trabajadores/%d/dias/9999-12-31".formatted(sindi.getId());
        var cambiar = comoAdmin(HttpMethod.PUT, url, dia());
        var volver = comoAdmin(HttpMethod.DELETE, url, null);
        var leer = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/%d/dias?desde=9999-12-30&hasta=9999-12-31"
                .formatted(sindi.getId()), null);

        for (var r : List.of(cambiar, volver, leer)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(mensaje(r)).isEqualTo("El año debe estar entre 1 y 9998.");
        }
    }

    /** El año de los días que se leen va del 1 al 9998, en las dos fechas. */
    @Test
    void los_dias_se_leen_del_anio_1_al_9998() throws Exception {
        String url = "/api/admin/trabajadores/" + sindi.getId() + "/dias?desde=%s&hasta=%s";

        var ultimoAnio = comoAdmin(HttpMethod.GET, url.formatted("9998-12-30", "9998-12-31"), null);
        var primerAnio = comoAdmin(HttpMethod.GET, url.formatted("0001-01-01", "0001-01-02"), null);
        var acabaEn9999 = comoAdmin(HttpMethod.GET, url.formatted("9998-12-31", "9999-01-01"), null);
        var empiezaEnElAnio0 = comoAdmin(HttpMethod.GET, url.formatted("0000-12-31", "0001-01-01"), null);

        assertThat(ultimoAnio.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(primerAnio.getStatusCode()).isEqualTo(HttpStatus.OK);
        for (var r : List.of(acabaEn9999, empiezaEnElAnio0)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(mensaje(r)).isEqualTo("El año debe estar entre 1 y 9998.");
        }
    }

    @Test
    void el_horario_y_los_dias_de_una_trabajadora_que_no_existe_responden_404() throws Exception {
        var horario = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/999999/horario", null);
        var dias = comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/999999/dias?desde=2030-01-15&hasta=2030-01-16", null);

        for (var r : List.of(horario, dias)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
            assertThat(mensaje(r)).isEqualTo("Trabajador no encontrado con id: 999999");
        }
    }

    @Test
    void guardar_el_horario_cambiar_un_dia_y_volver_al_habitual_responden_con_lo_que_queda() throws Exception {
        String url = "/api/admin/trabajadores/%d/dias/2030-01-22".formatted(sindi.getId());

        var guardado = guardarHorario(horario("TUESDAY 16:00 20:00", "TUESDAY 10:00 14:00"));
        var cambiado = comoAdmin(HttpMethod.PUT, url, dia("16:00 18:00", "09:00 12:00"));
        var vuelto = comoAdmin(HttpMethod.DELETE, url, null);

        assertThat(json.readTree(guardado.getBody())).isEqualTo(json.readTree("""
                {"tramos":[{"dia":"TUESDAY","horaInicio":"10:00:00","horaFin":"14:00:00"},
                           {"dia":"TUESDAY","horaInicio":"16:00:00","horaFin":"20:00:00"}]}"""));
        assertThat(json.readTree(cambiado.getBody())).isEqualTo(json.readTree("""
                {"fecha":"2030-01-22","cambiado":true,
                 "tramos":[{"horaInicio":"09:00:00","horaFin":"12:00:00"},{"horaInicio":"16:00:00","horaFin":"18:00:00"}]}"""));
        assertThat(json.readTree(vuelto.getBody())).isEqualTo(json.readTree("""
                {"fecha":"2030-01-22","cambiado":false,
                 "tramos":[{"horaInicio":"10:00:00","horaFin":"14:00:00"},{"horaInicio":"16:00:00","horaFin":"20:00:00"}]}"""));
    }

    /** Una cita que el horario nuevo sigue cubriendo (aunque sea justo, de principio a fin) no impide cambiarlo. */
    @Test
    void una_cita_que_sigue_dentro_del_horario_no_impide_cambiarlo() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        var servicio = datos.servicio("Manicura", 60);
        datos.cita(datos.clienta("Laura"), sindi, servicio, LocalDateTime.of(2030, 1, 22, 11, 0), EstadoCita.CONFIRMADA);

        var horarioNuevo = guardarHorario(horario("TUESDAY 11:00 12:00"));
        var diaAMano = comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/%d/dias/2030-01-22".formatted(sindi.getId()),
                dia("10:30 12:00"));

        assertThat(horarioNuevo.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(diaAMano.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(turnosDe(LocalDate.of(2030, 1, 22))).isEqualTo("10:30-12:00 (a mano)");
    }

    /** Lo pasado no se reescribe: sus turnos cuentan en los informes (la ocupación). */
    @Test
    void los_dias_pasados_no_se_cambian_ni_vuelven_al_habitual() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        jdbc.update("INSERT INTO turnos (trabajador_id, fecha, hora_inicio, hora_fin) VALUES (?, ?, '10:00', '14:00')",
                sindi.getId(), HOY.minusDays(1));
        String url = "/api/admin/trabajadores/%d/dias/%s".formatted(sindi.getId(), HOY.minusDays(1));

        var cambiar = comoAdmin(HttpMethod.PUT, url, dia());
        var volver = comoAdmin(HttpMethod.DELETE, url, null);

        for (var r : List.of(cambiar, volver)) {
            assertThat(r.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(mensaje(r)).isEqualTo("Los días pasados no se cambian.");
        }
        assertThat(turnosDe(HOY.minusDays(1))).isEqualTo("10:00-14:00");
    }

    /** Quien no puede recibir citas no recibe turnos nuevos (si no, bajarían la ocupación de los informes). */
    @Test
    void completar_los_turnos_no_da_turnos_a_quien_no_puede_recibir_citas() throws Exception {
        guardarHorario(HORARIO_PARTIDO);
        jdbc.update("UPDATE trabajadores SET activo = 0 WHERE id = ?", sindi.getId());
        jdbc.update("DELETE FROM turnos WHERE trabajador_id = ? AND fecha > ?", sindi.getId(), LocalDate.of(2030, 2, 25));

        horarioService.completarTurnos();

        assertThat(turnosDe(ULTIMO_DIA)).isEmpty();
    }

    /**
     * Un día más allá de las 8 semanas puede tener turnos (al volver al habitual desde la semana que se mira): un
     * cambio de horario posterior también los rehace, salvo que estén cambiados a mano. Si no, al entrar en la
     * ventana seguirían con el horario de antes.
     */
    @Test
    void cambiar_el_horario_rehace_tambien_los_dias_con_turnos_mas_alla_de_las_8_semanas() throws Exception {
        LocalDate lejos = HOY.plusWeeks(10);                     // martes
        LocalDate lejosAMano = HOY.plusWeeks(11);
        guardarHorario(HORARIO_PARTIDO);
        comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/%d/dias/%s".formatted(sindi.getId(), lejos), dia());
        comoAdmin(HttpMethod.DELETE, "/api/admin/trabajadores/%d/dias/%s".formatted(sindi.getId(), lejos), null);
        comoAdmin(HttpMethod.PUT, "/api/admin/trabajadores/%d/dias/%s".formatted(sindi.getId(), lejosAMano),
                dia("12:00 15:00"));
        assertThat(turnosDe(lejos)).isEqualTo("10:00-14:00 16:00-20:00");

        var r = guardarHorario(horario("TUESDAY 09:00 15:00"));

        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(turnosDe(lejos)).isEqualTo("09:00-15:00");
        assertThat(turnosDe(lejosAMano)).isEqualTo("12:00-15:00 (a mano)");
    }

    /** Los tramos de un día: "10:00-14:00 16:00-20:00", con " (a mano)" si está cambiado. */
    private String turnosDe(LocalDate fecha) throws Exception {
        JsonNode d = json.readTree(comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/%d/dias?desde=%s&hasta=%s"
                .formatted(sindi.getId(), fecha, fecha), null).getBody()).get(0);
        List<String> tramos = new ArrayList<>();
        d.path("tramos").forEach(t -> tramos.add(t.path("horaInicio").asText().substring(0, 5) + "-"
                + t.path("horaFin").asText().substring(0, 5)));
        return String.join(" ", tramos) + (d.path("cambiado").asBoolean() ? " (a mano)" : "");
    }

    /**
     * Los turnos solo cambian a través del horario y de los días a mano: los endpoints antiguos (un turno suelto o la
     * semana en lote) no marcaban el día como cambiado, y el horario habitual los habría pisado sin avisar.
     */
    @Test
    void los_turnos_ya_no_se_cambian_sueltos_sin_pasar_por_el_horario() {
        String turno = "{\"trabajadorId\":%d,\"fecha\":\"2030-02-04\",\"horaInicio\":\"10:00\",\"horaFin\":\"14:00\"}"
                .formatted(sindi.getId());
        assertThat(List.of(
                comoAdmin(HttpMethod.GET, "/api/admin/trabajadores/" + sindi.getId() + "/turnos", null),
                comoAdmin(HttpMethod.POST, "/api/admin/turnos", turno),
                comoAdmin(HttpMethod.POST, "/api/admin/turnos/batch", "{}"),
                comoAdmin(HttpMethod.PUT, "/api/admin/turnos/1", turno),
                comoAdmin(HttpMethod.DELETE, "/api/admin/turnos/1", null))
        ).extracting(ResponseEntity::getStatusCode).containsOnly(HttpStatus.NOT_FOUND);
    }

    /**
     * Una reserva de tarde justo mientras se quita la tarde del horario: o la reserva llega antes (y el horario no
     * se cambia, 409) o después (y la reserva no cabe, 409); nunca salen bien las dos. Se repite en varias rondas.
     */
    @Test
    void reservar_mientras_se_cambia_el_horario_nunca_deja_una_cita_fuera() throws Exception {
        var servicio = datos.servicio("Manicura", 60);
        List<String> resultados = new ArrayList<>();
        ExecutorService hilos = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < 10; i++) {
                guardarHorario(HORARIO_PARTIDO);
                var clienta = datos.clienta("Carrera" + i);
                HttpHeaders h = new HttpHeaders();
                h.setContentType(MediaType.APPLICATION_JSON);
                h.setBearerAuth(jwtService.generateToken(clienta));
                String reserva = "{\"idServicio\":%d,\"idTrabajador\":%d,\"fechaHoraInicio\":\"2030-02-%02dT17:00:00\"}"
                        .formatted(servicio.getId(), sindi.getId(), 4 + i % 5);
                var salida = new CountDownLatch(1);
                var reservar = hilos.submit(() -> {
                    salida.await();
                    return http.exchange("/api/citas", HttpMethod.POST, new HttpEntity<>(reserva, h), String.class);
                });
                var cambiar = hilos.submit(() -> {
                    salida.await();
                    return guardarHorario(horario("MONDAY 10:00 14:00", "TUESDAY 10:00 14:00", "WEDNESDAY 10:00 14:00",
                            "THURSDAY 10:00 14:00", "FRIDAY 10:00 14:00"));
                });
                salida.countDown();
                HttpStatusCode reservada = reservar.get(60, TimeUnit.SECONDS).getStatusCode();
                HttpStatusCode cambiado = cambiar.get(60, TimeUnit.SECONDS).getStatusCode();
                resultados.add(reservada.is5xxServerError() || cambiado.is5xxServerError() ? "500"
                        : reservada.is2xxSuccessful() && cambiado.is2xxSuccessful() ? "las dos" : "una");
                jdbc.update("UPDATE citas SET estado = 'CANCELADA' WHERE trabajador_id = ?", sindi.getId());
            }
        } finally {
            hilos.shutdownNow();
        }
        assertThat(resultados).doesNotContain("500", "las dos");
    }
}
