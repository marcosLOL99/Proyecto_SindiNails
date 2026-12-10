package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CreateUpdateServicioDto;
import com.SindiNails.backend.dto.ServicioAdminDto;
import com.SindiNails.backend.service.ServicioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** El catálogo en el panel (solo administración): todos los servicios, también los ocultos, y su gestión. */
@RestController
@RequestMapping("/api/admin/servicios")
@RequiredArgsConstructor
public class AdminServiciosController {

    private final ServicioService servicioService;

    @GetMapping
    public List<ServicioAdminDto> getServicios() {
        return servicioService.getServiciosDelPanel();
    }

    @PostMapping
    public ResponseEntity<ServicioAdminDto> createServicio(@Valid @RequestBody CreateUpdateServicioDto servicioDto) {
        return new ResponseEntity<>(servicioService.createServicio(servicioDto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ServicioAdminDto> updateServicio(@PathVariable Long id,
                                                           @Valid @RequestBody CreateUpdateServicioDto servicioDto) {
        return ResponseEntity.ok(servicioService.updateServicio(id, servicioDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteServicio(@PathVariable Long id) {
        servicioService.deleteServicio(id);
        return ResponseEntity.noContent().build();
    }
}
