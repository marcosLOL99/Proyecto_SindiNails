package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.AgendaDto;
import com.SindiNails.backend.service.AgendaService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** La agenda del panel (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminAgendaController {

    private final AgendaService agendaService;

    /** De {@code desde} a {@code hasta}, los dos incluidos. */
    @GetMapping("/agenda")
    public ResponseEntity<AgendaDto> getAgenda(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return ResponseEntity.ok(agendaService.getAgenda(desde, hasta));
    }
}
