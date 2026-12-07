package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CajaDto;
import com.SindiNails.backend.service.CajaService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** La caja del día (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCajaController {

    private final CajaService cajaService;

    @GetMapping("/caja")
    public ResponseEntity<CajaDto> getCaja(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dia) {
        return ResponseEntity.ok(cajaService.getCaja(dia));
    }
}
