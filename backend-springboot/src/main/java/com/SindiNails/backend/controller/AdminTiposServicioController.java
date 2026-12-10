package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.CreateUpdateTipoServicioDto;
import com.SindiNails.backend.dto.ServicioAdminDto;
import com.SindiNails.backend.dto.TipoServicioDto;
import com.SindiNails.backend.service.ServicioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Las categorías del catálogo en el panel (solo administración): crear, renombrar, borrar y ordenar, y ordenar los
 * servicios de cada una. Se leen en {@link TipoServicioController}.
 */
@RestController
@RequestMapping("/api/admin/tiposervicios")
@RequiredArgsConstructor
public class AdminTiposServicioController {

    private final ServicioService servicioService;

    @PostMapping
    public ResponseEntity<TipoServicioDto> crear(@Valid @RequestBody CreateUpdateTipoServicioDto datos) {
        return new ResponseEntity<>(servicioService.crearTipo(datos), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public TipoServicioDto renombrar(@PathVariable Long id, @Valid @RequestBody CreateUpdateTipoServicioDto datos) {
        return servicioService.renombrarTipo(id, datos);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> borrar(@PathVariable Long id) {
        servicioService.borrarTipo(id);
        return ResponseEntity.noContent().build();
    }

    /** El orden nuevo de todas las categorías: sus ids, de la primera a la última. */
    @PutMapping("/orden")
    public List<TipoServicioDto> ordenar(@RequestBody List<Long> ids) {
        return servicioService.ordenarTipos(ids);
    }

    /** El orden nuevo de los servicios de la categoría (también los ocultos): sus ids, del primero al último. */
    @PutMapping("/{id}/servicios/orden")
    public List<ServicioAdminDto> ordenarServicios(@PathVariable Long id, @RequestBody List<Long> ids) {
        return servicioService.ordenarServicios(id, ids);
    }
}
