package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.EditarUsuarioDto;
import com.SindiNails.backend.dto.UsuarioDto;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** El perfil de la usuaria que ha iniciado sesión. */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UsuarioController {

    private final UsuarioService usuarioService;

    @GetMapping("/me")
    public ResponseEntity<UsuarioDto> getAuthenticatedUser(@AuthenticationPrincipal Usuario usuario) {
        return ResponseEntity.ok(usuarioService.getPerfil(usuario));
    }

    @PutMapping("/me")
    public ResponseEntity<UsuarioDto> updateAuthenticatedUser(@AuthenticationPrincipal Usuario usuario,
                                                              @Valid @RequestBody EditarUsuarioDto updateUserDto) {
        return ResponseEntity.ok(usuarioService.editarPerfil(usuario, updateUserDto));
    }
}
