package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CreateUpdateServicioDto;
import com.SindiNails.backend.dto.ServicioDto;
import com.SindiNails.backend.service.ServicioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Alta, edición y borrado de servicios del catálogo (solo administración; el catálogo se lee en ServiciosController). */
@RestController
@RequestMapping("/api/admin/servicios")
@RequiredArgsConstructor
public class AdminServiciosController {

    private final ServicioService servicioService;

    @PostMapping
    public ResponseEntity<ServicioDto> createServicio(@Valid @RequestBody CreateUpdateServicioDto servicioDto) {
        return new ResponseEntity<>(servicioService.createServicio(servicioDto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ServicioDto> updateServicio(@PathVariable Long id,
                                                      @Valid @RequestBody CreateUpdateServicioDto servicioDto) {
        return ResponseEntity.ok(servicioService.updateServicio(id, servicioDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteServicio(@PathVariable Long id) {
        servicioService.deleteServicio(id);
        return ResponseEntity.noContent().build();
    }
}
