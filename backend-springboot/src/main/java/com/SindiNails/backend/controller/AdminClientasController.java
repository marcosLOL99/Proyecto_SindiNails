package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.UsuarioDto;
import com.SindiNails.backend.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Gestión de clientas (solo administración; las administradoras no aparecen ni se tocan por aquí). */
@RestController
@RequestMapping("/api/admin/clientes")
@RequiredArgsConstructor
public class AdminClientasController {

    private final UsuarioService usuarioService;

    @GetMapping
    public ResponseEntity<List<UsuarioDto>> getAllClientes() {
        return ResponseEntity.ok(usuarioService.getAllClientes());
    }

    @PutMapping("/{id}")
    public ResponseEntity<UsuarioDto> updateUsuario(@PathVariable Long id, @Valid @RequestBody UsuarioDto usuarioDto) {
        return ResponseEntity.ok(usuarioService.updateUsuario(id, usuarioDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUsuario(@PathVariable Long id) {
        usuarioService.deleteUsuario(id);
        return ResponseEntity.noContent().build();
    }
}
