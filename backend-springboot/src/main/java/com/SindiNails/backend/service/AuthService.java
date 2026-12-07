package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.AuthResponseDto;
import com.SindiNails.backend.dto.LoginDto;
import com.SindiNails.backend.dto.RegistroDto;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioUsuario;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final RepositorioUsuario repositorioUsuario;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    /**
     * Crea la cuenta. Si el salón ya tenía una ficha sin cuenta con ese email (una clienta que pidió
     * cita por teléfono), la completa en vez de crear otra: así conserva su historial y sus citas.
     */
    public AuthResponseDto register(RegistroDto request) {
        var existente = repositorioUsuario.findByEmail(request.getEmail());
        boolean esFichaSinCuenta = existente
                .filter(u -> u.getPassword() == null && u.getRole() == Role.USER)
                .isPresent();
        if (existente.isPresent() && !esFichaSinCuenta) {
            throw new ReglaDeNegocioException("El email ya está en uso.");
        }

        var user = existente.orElseGet(() -> Usuario.builder().email(request.getEmail()).role(Role.USER).build());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setNombre(request.getNombre());
        user.setApellidos(request.getApellidos());
        user.setTelefono(request.getTelefono());
        try {
            repositorioUsuario.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            // Otro registro con el mismo email ha ganado la carrera entre la comprobación y el guardado.
            throw new ReglaDeNegocioException("El email ya está en uso.");
        }
        var jwtToken = jwtService.generateToken(user);
        return AuthResponseDto.builder().token(jwtToken).build();
    }

    public AuthResponseDto login(LoginDto request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );
        var user = repositorioUsuario.findByEmail(request.getEmail())
                .orElseThrow();
        var jwtToken = jwtService.generateToken(user);
        return AuthResponseDto.builder().token(jwtToken).build();
    }
}