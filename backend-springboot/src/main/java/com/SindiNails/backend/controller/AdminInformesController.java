package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.AgrupacionDeIngresos;
import com.SindiNails.backend.dto.InformeDto;
import com.SindiNails.backend.service.InformeService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** Los informes del panel (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminInformesController {

    private final InformeService informeService;

    /** El informe de {@code desde} a {@code hasta}, los dos días incluidos. */
    @GetMapping("/informes")
    public ResponseEntity<InformeDto> getInforme(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam AgrupacionDeIngresos agrupar) {
        return ResponseEntity.ok(informeService.getInforme(desde, hasta, agrupar));
    }
}
