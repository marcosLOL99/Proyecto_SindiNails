package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.Cobro;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.MetodoPago;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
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
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Los informes del panel (GET /api/admin/informes?desde=…&hasta=…&agrupar=DIA|MES, las dos fechas incluidas):
 * lo cobrado (por el día del cobro, como la caja), las citas del periodo (por el día de la cita), los servicios más
 * pedidos, la ocupación y lo cobrado por trabajadora, y las clientas nuevas frente a las habituales.
 *
 * Reloj congelado (15/01/2030). La base de datos es compartida: cada test usa su propio mes de 2028, que no usa
 * ningún otro test (los informes suman todo el salón).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class, RelojFijo.class})
class InformesApiTest {

    @Autowired TestRestTemplate http;
    @Autowired RepositorioUsuario usuarios;
    @Autowired RepositorioCita citas;
    @Autowired JwtService jwtService;
    @Autowired DatosDePrueba datos;
    @Autowired ObjectMapper json;

    private Usuario admin;
    private Usuario ana;
    private Trabajador sindi;
    private ServicioLocal manicura;

    @BeforeEach
    void datosBase() {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000001").password("x").role(Role.ADMIN).build());
        ana = datos.clienta("Ana");
        sindi = datos.trabajadora("Sindi");
        manicura = datos.servicio("Manicura", 30);
    }

    @Test
    void lo_cobrado_cuenta_el_dia_del_cobro_y_sale_dia_a_dia_con_los_dias_sin_cobros_a_cero() throws Exception {
        cobrada(ana, sindi, manicura, at(2028, 1, 31, 10), "15.00", at(2028, 2, 1, 9)); // cita de antes, cobro de dentro
        cobrada(ana, sindi, manicura, at(2028, 2, 3, 10), "20.00", at(2028, 2, 3, 10));
        cobrada(ana, sindi, manicura, at(2028, 2, 3, 11), "14.50", at(2028, 2, 3, 11));
        cobrada(ana, sindi, manicura, at(2028, 2, 7, 10), "30.00", at(2028, 2, 8, 9)); // cobrado al día siguiente

        JsonNode informe = informe("2028-02-01", "2028-02-07", "DIA");

        assertThat(informe.path("cobrado").decimalValue()).isEqualByComparingTo("49.50");
        assertThat(informe.path("cobros").asInt()).isEqualTo(3);
        assertThat(ingresos(informe)).containsExactly(
                "2028-02-01 15 1", "2028-02-02 0 0", "2028-02-03 34.5 2", "2028-02-04 0 0",
                "2028-02-05 0 0", "2028-02-06 0 0", "2028-02-07 0 0");
    }

    @Test
    void por_meses_suma_lo_cobrado_de_cada_mes() throws Exception {
        cobrada(ana, sindi, manicura, at(2028, 7, 3, 10), "20.00", at(2028, 7, 3, 10));
        cobrada(ana, sindi, manicura, at(2028, 7, 31, 23), "10.00", at(2028, 7, 31, 23));
        cobrada(ana, sindi, manicura, at(2028, 9, 1, 10), "5.25", at(2028, 9, 1, 10));

        JsonNode informe = informe("2028-07-01", "2028-09-30", "MES");

        assertThat(ingresos(informe)).containsExactly("2028-07-01 30 2", "2028-08-01 0 0", "2028-09-01 5.25 1");
        assertThat(informe.path("cobrado").decimalValue()).isEqualByComparingTo("35.25");
    }

    @Test
    void las_citas_del_periodo_van_por_el_dia_de_la_cita_y_dicen_las_canceladas_y_los_no_vino() throws Exception {
        datos.cita(ana, sindi, manicura, at(2028, 3, 1, 10), EstadoCita.COMPLETADA);
        datos.cita(ana, sindi, manicura, at(2028, 3, 2, 10), EstadoCita.CONFIRMADA);
        datos.cita(ana, sindi, manicura, at(2028, 3, 3, 10), EstadoCita.CANCELADA);
        datos.cita(ana, sindi, manicura, at(2028, 3, 4, 10), EstadoCita.NO_PRESENTADA);
        datos.cita(ana, sindi, manicura, at(2028, 3, 8, 0), EstadoCita.CONFIRMADA); // el día siguiente al último

        JsonNode citasDelPeriodo = informe("2028-03-01", "2028-03-07", "DIA").path("citas");

        assertThat(citasDelPeriodo.path("total").asInt()).isEqualTo(4);
        assertThat(citasDelPeriodo.path("canceladas").asInt()).isEqualTo(1);
        assertThat(citasDelPeriodo.path("noVino").asInt()).isEqualTo(1);
    }

    @Test
    void los_servicios_mas_pedidos_cuentan_sus_citas_sin_cancelar_de_mas_a_menos() throws Exception {
        ServicioLocal pedicura = datos.servicio("Pedicura", 60);
        ServicioLocal acrilicas = datos.servicio("Acrílicas", 90);
        datos.cita(ana, sindi, pedicura, at(2028, 4, 1, 10), EstadoCita.COMPLETADA);
        datos.cita(ana, sindi, pedicura, at(2028, 4, 2, 10), EstadoCita.NO_PRESENTADA);
        datos.cita(ana, sindi, pedicura, at(2028, 4, 3, 10), EstadoCita.CANCELADA);
        datos.cita(ana, sindi, manicura, at(2028, 4, 4, 10), EstadoCita.CONFIRMADA);
        datos.cita(ana, sindi, acrilicas, at(2028, 4, 5, 10), EstadoCita.COMPLETADA);
        datos.cita(ana, sindi, acrilicas, at(2028, 4, 6, 10), EstadoCita.CANCELADA);

        JsonNode servicios = informe("2028-04-01", "2028-04-30", "DIA").path("servicios");

        // Con las mismas citas, por nombre.
        assertThat(StreamSupport.stream(servicios.spliterator(), false)
                .map(s -> s.path("nombre").asText() + " " + s.path("citas").asInt()))
                .containsExactly("Pedicura 2", "Acrílicas 1", "Manicura 1");
    }

    @Test
    void la_ocupacion_son_las_horas_con_cita_entre_las_horas_de_turno_sin_ausencias_ni_cierres() throws Exception {
        Trabajador bea = datos.trabajadora("Bea");
        LocalDate lunes = LocalDate.of(2028, 5, 1);
        datos.turno(sindi, lunes, "10:00", "14:00");                          // 240 min
        datos.ausencia(sindi, at(2028, 5, 1, 12), at(2028, 5, 1, 13));       // -60 min
        datos.turno(sindi, lunes.plusDays(1), "10:00", "14:00");              // cerrado todo el día: 0 min
        datos.bloqueoGlobal(lunes.plusDays(1).atStartOfDay(), lunes.plusDays(2).atStartOfDay());
        datos.turno(sindi, lunes.plusDays(2), "16:00", "18:00");              // 120 min → 300 min de turno
        datos.cita(ana, sindi, manicura, at(2028, 5, 1, 10), EstadoCita.COMPLETADA);   // 30 min
        datos.cita(ana, sindi, manicura, at(2028, 5, 3, 16), EstadoCita.CONFIRMADA);   // 30 min
        datos.cita(ana, sindi, datos.servicio("Esmaltado", 90), at(2028, 5, 3, 16).plusMinutes(30),
                EstadoCita.COMPLETADA);                                                     // 90 min → 150 min
        datos.cita(ana, sindi, manicura, at(2028, 5, 1, 11), EstadoCita.NO_PRESENTADA);
        datos.cita(ana, sindi, manicura, at(2028, 5, 1, 13), EstadoCita.CANCELADA);
        datos.turno(bea, lunes, "10:00", "15:00");                           // 300 min, sin citas
        cobrada(ana, sindi, manicura, at(2028, 5, 4, 10), "25.00", at(2028, 5, 4, 10)); // fuera de turno: 30 min más

        JsonNode informe = informe("2028-05-01", "2028-05-07", "DIA");

        JsonNode deSindi = deLaTrabajadora(informe, sindi);
        assertThat(deSindi.path("nombre").asText()).isEqualTo("Sindi");
        assertThat(deSindi.path("color").asText()).isEqualTo(sindi.getColor().name());
        assertThat(deSindi.path("citas").asInt()).isEqualTo(4);
        assertThat(deSindi.path("minutosConCita").asInt()).isEqualTo(180);
        assertThat(deSindi.path("minutosDeTurno").asInt()).isEqualTo(300);
        assertThat(deSindi.path("ocupacion").asDouble()).isEqualTo(0.6);
        assertThat(deSindi.path("cobrado").decimalValue()).isEqualByComparingTo("25.00");
        JsonNode deBea = deLaTrabajadora(informe, bea);
        assertThat(deBea.path("ocupacion").asDouble()).isEqualTo(0.0);
        assertThat(deBea.path("cobrado").decimalValue()).isEqualByComparingTo("0");
        assertThat(informe.path("ocupacion").asDouble()).isEqualTo(0.3); // 180 de 600 min del equipo
    }

    @Test
    void una_ausencia_y_un_cierre_que_se_pisan_no_se_restan_dos_veces_del_turno() throws Exception {
        LocalDate dia = LocalDate.of(2028, 5, 15);
        datos.turno(sindi, dia, "10:00", "14:00");                                       // 240 min
        datos.ausencia(sindi, at(2028, 5, 15, 12), at(2028, 5, 15, 13));
        datos.bloqueoGlobal(at(2028, 5, 15, 12).plusMinutes(30), at(2028, 5, 15, 13).plusMinutes(30)); // 12:00–13:30

        JsonNode informe = informe("2028-05-15", "2028-05-15", "DIA");

        assertThat(deLaTrabajadora(informe, sindi).path("minutosDeTurno").asInt()).isEqualTo(150);
    }

    @Test
    void sin_turnos_la_ocupacion_es_nula_y_solo_salen_las_trabajadoras_con_algo_en_el_periodo() throws Exception {
        Trabajador sinNada = datos.trabajadora("Carla");
        datos.cita(ana, sindi, manicura, at(2028, 6, 2, 10), EstadoCita.COMPLETADA);

        JsonNode informe = informe("2028-06-01", "2028-06-07", "DIA");

        assertThat(informe.path("ocupacion").isNull()).isTrue();
        assertThat(deLaTrabajadora(informe, sindi).path("ocupacion").isNull()).isTrue();
        assertThat(StreamSupport.stream(informe.path("trabajadoras").spliterator(), false)
                .map(t -> t.path("id").asLong())).containsExactly(sindi.getId()).doesNotContain(sinNada.getId());
    }

    @Test
    void nueva_es_la_clienta_cuya_primera_visita_cae_en_el_periodo_y_habitual_la_que_ya_habia_venido() throws Exception {
        Usuario bea = datos.clienta("Bea");
        Usuario carla = datos.clienta("Carla");
        Usuario dana = datos.clienta("Dana");
        Usuario eva = datos.clienta("Eva");
        // Ana: primera visita en el periodo (dos veces) → nueva.
        datos.cita(ana, sindi, manicura, at(2028, 10, 3, 10), EstadoCita.COMPLETADA);
        datos.cita(ana, sindi, manicura, at(2028, 10, 20, 10), EstadoCita.COMPLETADA);
        // Bea: ya vino antes y vuelve → habitual.
        datos.cita(bea, sindi, manicura, at(2028, 8, 3, 10), EstadoCita.COMPLETADA);
        datos.cita(bea, sindi, manicura, at(2028, 10, 4, 10), EstadoCita.COMPLETADA);
        // Carla: en el periodo solo una cancelada y un «No vino» → no cuenta.
        datos.cita(carla, sindi, manicura, at(2028, 10, 5, 10), EstadoCita.CANCELADA);
        datos.cita(carla, sindi, manicura, at(2028, 10, 6, 10), EstadoCita.NO_PRESENTADA);
        // Dana: vino antes, pero no en el periodo → no cuenta.
        datos.cita(dana, sindi, manicura, at(2028, 8, 4, 10), EstadoCita.COMPLETADA);
        // Eva: su primera visita es después del periodo → no cuenta.
        datos.cita(eva, sindi, manicura, at(2028, 11, 2, 10), EstadoCita.COMPLETADA);

        JsonNode clientas = informe("2028-10-01", "2028-10-31", "DIA").path("clientas");

        assertThat(clientas.path("nuevas").asInt()).isEqualTo(1);
        assertThat(clientas.path("habituales").asInt()).isEqualTo(1);
    }

    @Test
    void un_periodo_vacio_da_todo_a_cero() throws Exception {
        JsonNode informe = informe("2028-12-01", "2028-12-03", "DIA");

        assertThat(informe.path("cobrado").decimalValue()).isEqualByComparingTo("0");
        assertThat(ingresos(informe)).containsExactly("2028-12-01 0 0", "2028-12-02 0 0", "2028-12-03 0 0");
        assertThat(informe.path("citas").path("total").asInt()).isZero();
        assertThat(informe.path("servicios")).isEmpty();
        assertThat(informe.path("trabajadoras")).isEmpty();
        assertThat(informe.path("clientas")).isEqualTo(json.readTree("{\"nuevas\":0,\"habituales\":0}"));
    }

    @Test
    void el_periodo_acaba_despues_de_empezar_dura_como_mucho_366_dias_y_su_año_va_del_1_al_9998() throws Exception {
        assertThat(error("/api/admin/informes?desde=2028-02-02&hasta=2028-02-01&agrupar=DIA"))
                .isEqualTo("El periodo tiene que acabar el mismo día que empieza o después.");
        assertThat(error("/api/admin/informes?desde=2028-01-01&hasta=2029-01-01&agrupar=MES"))
                .isEqualTo("El periodo puede durar como mucho 366 días.");
        assertThat(error("/api/admin/informes?desde=9999-01-01&hasta=9999-01-02&agrupar=DIA"))
                .isEqualTo("El año debe estar entre 1 y 9998.");
        assertThat(error("/api/admin/informes?desde=2028-02-01&hasta=2028-02-02&agrupar=SEMANA"))
                .isEqualTo("El parámetro agrupar no tiene un formato válido.");
        assertThat(error("/api/admin/informes?desde=2028-02-01&agrupar=DIA")).isEqualTo("Falta el parámetro hasta.");
        assertThat(get("/api/admin/informes?desde=2028-01-01&hasta=2028-12-31&agrupar=MES", admin).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void una_clienta_no_ve_los_informes() {
        assertThat(get("/api/admin/informes?desde=2028-02-01&hasta=2028-02-07&agrupar=DIA", ana).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    // ---------------------------------------------------------------- utilidades

    private static LocalDateTime at(int año, int mes, int dia, int hora) {
        return LocalDateTime.of(año, mes, dia, hora, 0);
    }

    private void cobrada(Usuario clienta, Trabajador t, ServicioLocal s, LocalDateTime inicio, String importe,
                         LocalDateTime cuando) {
        Cita cita = datos.cita(clienta, t, s, inicio, EstadoCita.COMPLETADA);
        cita.setCobro(new Cobro(new BigDecimal(importe), MetodoPago.TARJETA, cuando));
        citas.save(cita);
    }

    /** "2028-02-03 34.5 2": fecha, importe (sin ceros al final) y número de cobros de cada tramo. */
    private static List<String> ingresos(JsonNode informe) {
        return StreamSupport.stream(informe.path("ingresos").spliterator(), false)
                .map(i -> i.path("fecha").asText() + " "
                        + i.path("importe").decimalValue().stripTrailingZeros().toPlainString()
                        + " " + i.path("cobros").asInt())
                .toList();
    }

    private static JsonNode deLaTrabajadora(JsonNode informe, Trabajador t) {
        return StreamSupport.stream(informe.path("trabajadoras").spliterator(), false)
                .filter(x -> x.path("id").asLong() == t.getId()).findFirst().orElseThrow();
    }

    private JsonNode informe(String desde, String hasta, String agrupar) throws Exception {
        var r = get("/api/admin/informes?desde=%s&hasta=%s&agrupar=%s".formatted(desde, hasta, agrupar), admin);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json.readTree(r.getBody());
    }

    private String error(String url) throws Exception {
        var r = get(url, admin);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        return json.readTree(r.getBody()).path("message").asText();
    }

    private ResponseEntity<String> get(String url, Usuario quien) {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(jwtService.generateToken(quien));
        return http.exchange(url, HttpMethod.GET, new HttpEntity<>(null, h), String.class);
    }
}
