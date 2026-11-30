package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.AdminCreateCitaDto;
import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.dto.CitasPorDiaDto;
import com.SindiNails.backend.dto.CreateCitaDto;
import com.SindiNails.backend.service.CitaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Citas de todas las clientas y resumen semanal del panel (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCitasController {

    private final CitaService citaService;

    @GetMapping("/citas")
    public ResponseEntity<List<CitaDto>> getAllCitas() {
        return ResponseEntity.ok(citaService.getAllCitas());
    }

    @PostMapping("/citas")
    public ResponseEntity<CitaDto> createCitaByAdmin(@Valid @RequestBody AdminCreateCitaDto createCitaDto) {
        return new ResponseEntity<>(citaService.createCitaByAdmin(createCitaDto), HttpStatus.CREATED);
    }

    @PutMapping("/citas/{id}")
    public ResponseEntity<CitaDto> updateCita(@PathVariable Long id, @Valid @RequestBody CreateCitaDto updateCitaDto) {
        return ResponseEntity.ok(citaService.updateCita(id, updateCitaDto));
    }

    @DeleteMapping("/citas/{id}")
    public ResponseEntity<Void> deleteCita(@PathVariable Long id) {
        citaService.deleteCita(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/stats/citas-semanales")
    public ResponseEntity<List<CitasPorDiaDto>> getCitasSemanales() {
        return ResponseEntity.ok(citaService.getCitasUltimaSemana());
    }
}
