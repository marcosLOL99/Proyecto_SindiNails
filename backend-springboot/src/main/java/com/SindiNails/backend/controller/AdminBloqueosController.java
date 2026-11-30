package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.BloqueoDto;
import com.SindiNails.backend.service.PeriodoNoDisponibleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Ausencias de una trabajadora y bloqueos globales del salón (solo administración). */
@RestController
@RequestMapping("/api/admin/bloqueos")
@RequiredArgsConstructor
public class AdminBloqueosController {

    private final PeriodoNoDisponibleService periodoNoDisponibleService;

    @PostMapping
    public ResponseEntity<BloqueoDto> crearBloqueo(@Valid @RequestBody BloqueoDto bloqueoDto) {
        return new ResponseEntity<>(periodoNoDisponibleService.crearBloqueo(bloqueoDto), HttpStatus.CREATED);
    }

    @GetMapping("/trabajador/{trabajadorId}")
    public ResponseEntity<List<BloqueoDto>> getBloqueosPorTrabajador(@PathVariable Long trabajadorId) {
        return ResponseEntity.ok(periodoNoDisponibleService.getBloqueosPorTrabajador(trabajadorId));
    }

    @GetMapping("/globales")
    public ResponseEntity<List<BloqueoDto>> getBloqueosGlobales() {
        return ResponseEntity.ok(periodoNoDisponibleService.getBloqueosGlobales());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarBloqueo(@PathVariable Long id) {
        periodoNoDisponibleService.eliminarBloqueo(id);
        return ResponseEntity.noContent().build();
    }
}
