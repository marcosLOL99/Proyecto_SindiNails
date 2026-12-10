package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.AvisosDto;
import com.SindiNails.backend.service.AvisosService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Los avisos del resumen del panel (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminAvisosController {

    private final AvisosService avisosService;

    @GetMapping("/avisos")
    public ResponseEntity<AvisosDto> getAvisos() {
        return ResponseEntity.ok(avisosService.getAvisos());
    }
}
