package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.AdminCreateCitaDto;
import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.dto.CitasPorDiaDto;
import com.SindiNails.backend.dto.CobrarCitaDto;
import com.SindiNails.backend.dto.CreateCitaDto;
import com.SindiNails.backend.service.CitaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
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

    /** Cobra la cita y la da por completada. */
    @PostMapping("/citas/{id}/cobro")
    public ResponseEntity<CitaDto> cobrarCita(@PathVariable Long id, @Valid @RequestBody CobrarCitaDto cobro) {
        return ResponseEntity.ok(citaService.cobrar(id, cobro));
    }

    /** Las horas libres para mover la cita (no se solapa consigo misma). */
    @GetMapping("/citas/{id}/horas-libres")
    public ResponseEntity<List<String>> getHorasParaMover(
            @PathVariable Long id,
            @RequestParam Long trabajadorId,
            @RequestParam Long servicioId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return ResponseEntity.ok(citaService.getHorasParaMover(id, trabajadorId, servicioId, fecha));
    }

    /** Cancela desde el salón, sin la regla de las 12 horas: la cita queda en el historial. */
    @PatchMapping("/citas/{id}/cancelar")
    public ResponseEntity<CitaDto> cancelarDesdeElSalon(@PathVariable Long id) {
        return ResponseEntity.ok(citaService.cancelarDesdeElSalon(id));
    }

    @PatchMapping("/citas/{id}/no-presentada")
    public ResponseEntity<CitaDto> marcarNoPresentada(@PathVariable Long id) {
        return ResponseEntity.ok(citaService.marcarNoPresentada(id));
    }

    @DeleteMapping("/citas/{id}/cobro")
    public ResponseEntity<CitaDto> anularCobro(@PathVariable Long id) {
        return ResponseEntity.ok(citaService.anularCobro(id));
    }

    @DeleteMapping("/citas/{id}/no-presentada")
    public ResponseEntity<CitaDto> deshacerNoPresentada(@PathVariable Long id) {
        return ResponseEntity.ok(citaService.deshacerNoPresentada(id));
    }

    @GetMapping("/stats/citas-semanales")
    public ResponseEntity<List<CitasPorDiaDto>> getCitasSemanales() {
        return ResponseEntity.ok(citaService.getCitasUltimaSemana());
    }
}
