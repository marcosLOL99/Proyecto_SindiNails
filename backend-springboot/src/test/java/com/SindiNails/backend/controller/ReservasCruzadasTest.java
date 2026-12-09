package com.SindiNails.backend.controller;

import com.SindiNails.backend.TestcontainersConfiguration;
import com.SindiNails.backend.model.*;
import com.SindiNails.backend.repository.RepositorioUsuario;
import com.SindiNails.backend.service.JwtService;
import com.SindiNails.backend.support.DatosDePrueba;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.IntFunction;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Una reserva que se cruza con una ausencia de la misma trabajadora, un cierre del salón o deshacer «No vino» en
 * ese hueco: gana una de las dos, nunca las dos. Si ganaran las dos, quedaría una cita confirmada dentro de una
 * ausencia o dos citas en el mismo hueco. Lo mismo con un cambio de horario está en HorarioHabitualApiTest.
 *
 * Una carrera no se da en todos los intentos, así que cada test la repite en varias rondas, cada una con su
 * trabajadora. Servidor real (RANDOM_PORT). Días de febrero de 2030 propios de este test, y de septiembre de 2031
 * para los bloqueos globales (un bloqueo global choca con las citas que otros tests dejan en 2030).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DatosDePrueba.class})
class ReservasCruzadasTest {

    private static final int RONDAS = 20;
    private static final LocalDate LUNES = LocalDate.of(2030, 2, 18);
    /** Un día por ronda: cada bloqueo global de una ronda no debe chocar con las citas de las demás. */
    private static final LocalDate PRIMER_DIA_GLOBALES = LocalDate.of(2031, 9, 1);

    @Autowired TestRestTemplate http;
    @Autowired DatosDePrueba datos;
    @Autowired RepositorioUsuario usuarios;
    @Autowired JwtService jwtService;

    @Test
    void una_reserva_y_una_ausencia_en_esa_hora_a_la_vez_no_salen_bien_las_dos() throws Exception {
        assertThat(rondas(sindi -> {
            datos.turno(sindi, LUNES, "10:00", "14:00");
            return () -> admin(HttpMethod.POST, "/api/admin/bloqueos", """
                    {"fechaHoraInicio":"%sT10:00:00","fechaHoraFin":"%sT12:00:00","motivo":"Médico",
                     "tipo":"TRABAJADOR","trabajadorId":%d}
                    """.formatted(LUNES, LUNES, sindi.getId()));
        })).doesNotContain("las dos");
    }

    @Test
    void una_reserva_y_un_bloqueo_global_en_esa_hora_a_la_vez_no_salen_bien_las_dos() throws Exception {
        assertThat(rondas(PRIMER_DIA_GLOBALES::plusDays, (sindi, dia) -> {
            datos.turno(sindi, dia, "10:00", "14:00");
            return () -> admin(HttpMethod.POST, "/api/admin/bloqueos", """
                    {"fechaHoraInicio":"%sT10:00:00","fechaHoraFin":"%sT12:00:00","motivo":"Festivo",
                     "tipo":"GLOBAL"}
                    """.formatted(dia, dia));
        })).doesNotContain("las dos");
    }

    /** Fase 9: una cita «No vino» deja libre su hueco; reservarlo y deshacer «No vino» a la vez no salen bien las dos. */
    @Test
    void una_reserva_en_el_hueco_de_una_cita_no_vino_y_deshacerlo_a_la_vez_no_salen_bien_las_dos() throws Exception {
        assertThat(rondas(sindi -> {
            datos.turno(sindi, LUNES, "10:00", "14:00");
            Cita noVino = datos.cita(datos.clienta("Marta"), sindi, servicio, LUNES.atTime(10, 0), EstadoCita.NO_PRESENTADA);
            return () -> admin(HttpMethod.DELETE, "/api/admin/citas/" + noVino.getId() + "/no-presentada", null);
        })).doesNotContain("las dos");
    }

    // ---------------------------------------------------------------- utilidades

    private Usuario admin;
    private ServicioLocal servicio;

    /**
     * En cada ronda, una trabajadora nueva: se prepara su horario y, a la vez, una clienta reserva a las 10:00
     * y la administración hace el cambio (la función devuelve la petición del cambio, sin lanzarla todavía).
     * Devuelve el resultado de cada ronda: "reserva", "cambio" o "las dos" (las dos acabaron bien).
     */
    private List<String> rondas(Function<Trabajador, Callable<ResponseEntity<String>>> prepararCambio) throws Exception {
        return rondas(ronda -> LUNES, (sindi, dia) -> prepararCambio.apply(sindi));
    }

    /** Como {@link #rondas(Function)}, pero cada ronda reserva el día que le toca (diaDeLaRonda). */
    private List<String> rondas(IntFunction<LocalDate> diaDeLaRonda,
                                BiFunction<Trabajador, LocalDate, Callable<ResponseEntity<String>>> prepararCambio)
            throws Exception {
        admin = usuarios.save(Usuario.builder().nombre("Admin").apellidos("Salón")
                .email("admin-" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                .telefono("600000000").password("x").role(Role.ADMIN).build());
        servicio = datos.servicio("Semipermanente", 60);
        List<String> resultados = new ArrayList<>();
        ExecutorService hilos = Executors.newFixedThreadPool(2);
        try {
            for (int i = 0; i < RONDAS; i++) {
                Trabajador sindi = datos.trabajadora("Sindi" + i);
                Usuario clienta = datos.clienta("Laura");
                LocalDate dia = diaDeLaRonda.apply(i);
                Callable<ResponseEntity<String>> cambio = prepararCambio.apply(sindi, dia);
                CountDownLatch salida = new CountDownLatch(1);
                Future<ResponseEntity<String>> reserva = hilos.submit(() -> {
                    salida.await();
                    return reservar(clienta, sindi, dia);
                });
                Future<ResponseEntity<String>> delAdmin = hilos.submit(() -> {
                    salida.await();
                    return cambio.call();
                });
                salida.countDown();
                boolean reservaBien = reserva.get(60, TimeUnit.SECONDS).getStatusCode().is2xxSuccessful();
                boolean cambioBien = delAdmin.get(60, TimeUnit.SECONDS).getStatusCode().is2xxSuccessful();
                resultados.add(reservaBien && cambioBien ? "las dos" : reservaBien ? "reserva" : cambioBien ? "cambio" : "ninguna");
            }
        } finally {
            hilos.shutdownNow();
        }
        return resultados;
    }

    private ResponseEntity<String> reservar(Usuario clienta, Trabajador t, LocalDate dia) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(clienta));
        return http.exchange("/api/citas", HttpMethod.POST, new HttpEntity<>("""
                {"idServicio":%d,"idTrabajador":%d,"fechaHoraInicio":"%sT10:00:00"}
                """.formatted(servicio.getId(), t.getId(), dia), h), String.class);
    }

    private ResponseEntity<String> admin(HttpMethod metodo, String url, String cuerpo) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        h.setBearerAuth(jwtService.generateToken(admin));
        return http.exchange(url, metodo, new HttpEntity<>(cuerpo, h), String.class);
    }
}
