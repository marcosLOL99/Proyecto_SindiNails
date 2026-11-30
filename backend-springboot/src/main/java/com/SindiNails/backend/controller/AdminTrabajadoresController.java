package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CreateUpdateTrabajadorDto;
import com.SindiNails.backend.dto.TrabajadorAdminDto;
import com.SindiNails.backend.service.TrabajadorService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Gestión de trabajadoras (solo administración; las activas para reservar se leen en TrabajadorController). */
@RestController
@RequestMapping("/api/admin/trabajadores")
@RequiredArgsConstructor
public class AdminTrabajadoresController {

    private final TrabajadorService trabajadorService;

    @GetMapping
    public ResponseEntity<List<TrabajadorAdminDto>> getAllTrabajadores() {
        return ResponseEntity.ok(trabajadorService.getAllTrabajadores());
    }

    @PostMapping
    public ResponseEntity<TrabajadorAdminDto> createTrabajador(@Valid @RequestBody CreateUpdateTrabajadorDto trabajadorDto) {
        return new ResponseEntity<>(trabajadorService.createTrabajador(trabajadorDto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TrabajadorAdminDto> updateTrabajador(@PathVariable Long id,
                                                               @Valid @RequestBody CreateUpdateTrabajadorDto trabajadorDto) {
        return ResponseEntity.ok(trabajadorService.updateTrabajador(id, trabajadorDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTrabajador(@PathVariable Long id) {
        trabajadorService.deleteTrabajador(id);
        return ResponseEntity.noContent().build();
    }
}
