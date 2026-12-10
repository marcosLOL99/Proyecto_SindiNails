package com.SindiNails.backend.config;

import com.SindiNails.backend.service.HorarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Mantiene la ventana de turnos del horario habitual: al arrancar (por si el servidor estuvo apagado) y cada noche,
 * cuando entra un día nuevo en la ventana.
 */
@Configuration
@EnableScheduling
@RequiredArgsConstructor
public class TareasProgramadas {

    private final HorarioService horarioService;

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 5 0 * * *", zone = "${app.zona-horaria}")
    public void completarTurnos() {
        horarioService.completarTurnos();
    }
}
