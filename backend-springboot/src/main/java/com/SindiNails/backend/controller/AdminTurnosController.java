package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CreateTurnoBatchDto;
import com.SindiNails.backend.dto.CreateUpdateTurnoDto;
import com.SindiNails.backend.dto.TurnoDto;
import com.SindiNails.backend.service.TurnoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Turnos de las trabajadoras: uno a uno o la semana entera en lote (solo administración). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminTurnosController {

    private final TurnoService turnoService;

    @GetMapping("/trabajadores/{trabajadorId}/turnos")
    public ResponseEntity<List<TurnoDto>> getTurnosPorTrabajador(@PathVariable Long trabajadorId) {
        return ResponseEntity.ok(turnoService.getTurnosByTrabajador(trabajadorId));
    }

    @PostMapping("/turnos")
    public ResponseEntity<TurnoDto> createTurno(@Valid @RequestBody CreateUpdateTurnoDto turnoDto) {
        return new ResponseEntity<>(turnoService.createTurno(turnoDto), HttpStatus.CREATED);
    }

    @PostMapping("/turnos/batch")
    public ResponseEntity<List<TurnoDto>> createTurnoBatch(@Valid @RequestBody CreateTurnoBatchDto batchDto) {
        return new ResponseEntity<>(turnoService.createTurnoBatch(batchDto), HttpStatus.CREATED);
    }

    @PutMapping("/turnos/{id}")
    public ResponseEntity<TurnoDto> updateTurno(@PathVariable Long id, @Valid @RequestBody CreateUpdateTurnoDto turnoDto) {
        return ResponseEntity.ok(turnoService.updateTurno(id, turnoDto));
    }

    @DeleteMapping("/turnos/{id}")
    public ResponseEntity<Void> deleteTurno(@PathVariable Long id) {
        turnoService.deleteTurno(id);
        return ResponseEntity.noContent().build();
    }
}
