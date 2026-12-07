package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.ClientaAdminDto;
import com.SindiNails.backend.dto.FichaDeClientaDto;
import com.SindiNails.backend.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Gestión de clientas, con o sin cuenta en la web (solo administración; las administradoras no aparecen ni se tocan por aquí). */
@RestController
@RequestMapping("/api/admin/clientes")
@RequiredArgsConstructor
public class AdminClientasController {

    private final UsuarioService usuarioService;

    @GetMapping
    public ResponseEntity<List<ClientaAdminDto>> getAllClientes() {
        return ResponseEntity.ok(usuarioService.getAllClientes());
    }

    @GetMapping("/{id}/ficha")
    public ResponseEntity<FichaDeClientaDto> getFicha(@PathVariable Long id) {
        return ResponseEntity.ok(usuarioService.getFicha(id));
    }

    @PostMapping
    public ResponseEntity<ClientaAdminDto> crearClienta(@Valid @RequestBody ClientaAdminDto clienta) {
        return new ResponseEntity<>(usuarioService.crearClienta(clienta), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ClientaAdminDto> updateUsuario(@PathVariable Long id, @Valid @RequestBody ClientaAdminDto usuarioDto) {
        return ResponseEntity.ok(usuarioService.updateUsuario(id, usuarioDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUsuario(@PathVariable Long id) {
        usuarioService.deleteUsuario(id);
        return ResponseEntity.noContent().build();
    }
}
