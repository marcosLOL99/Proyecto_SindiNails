package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.ClientaAdminDto;
import com.SindiNails.backend.dto.EditarUsuarioDto;
import com.SindiNails.backend.dto.UsuarioDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioUsuario;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final RepositorioUsuario repositorioUsuario;
    private final RepositorioCita repositorioCita;

    /** Los datos de la usuaria que ha iniciado sesión (clienta o administradora). */
    public UsuarioDto getPerfil(Usuario usuaria) {
        return convertToDto(usuaria);
    }

    /** La usuaria cambia su nombre, apellidos y teléfono; el email y el rol no se cambian desde su perfil. */
    public UsuarioDto editarPerfil(Usuario usuaria, EditarUsuarioDto datos) {
        usuaria.setNombre(datos.getNombre());
        usuaria.setApellidos(datos.getApellidos());
        usuaria.setTelefono(datos.getTelefono());
        return convertToDto(repositorioUsuario.save(usuaria));
    }

    public List<ClientaAdminDto> getAllClientes() {
        return repositorioUsuario.findAllByRole(Role.USER).stream()
                .map(this::convertToClientaDto)
                .collect(Collectors.toList());
    }

    /** El salón da de alta a una clienta sin cuenta (sin contraseña): no puede entrar en la web hasta que se registre. */
    @Transactional
    public ClientaAdminDto crearClienta(ClientaAdminDto datos) {
        comprobarEmailLibre(datos.getEmail(), null);
        Usuario clienta = Usuario.builder().role(Role.USER).build();
        copiarDatos(datos, clienta);
        return convertToClientaDto(guardar(clienta));
    }

    @Transactional
    public ClientaAdminDto updateUsuario(Long id, ClientaAdminDto datos) {
        Usuario clienta = buscarClienta(id);
        if (datos.getEmail() == null && clienta.getPassword() != null) {
            throw new PeticionNoValidaException("Una clienta con cuenta necesita su email para entrar en la web.");
        }
        comprobarEmailLibre(datos.getEmail(), id);
        copiarDatos(datos, clienta);
        return convertToClientaDto(guardar(clienta));
    }

    /**
     * Antes de cambiar la entidad: con un cambio pendiente, la consulta lo volcaría a la base de datos y el
     * UNIQUE saltaría fuera del try de {@link #guardar}. Sin email (ClientaAdminDto lo deja nulo si está vacío)
     * no hay nada que pueda repetirse.
     */
    private void comprobarEmailLibre(String email, Long idDeLaClienta) {
        boolean emailDeOtraCuenta = email != null
                && repositorioUsuario.findByEmail(email)
                        .filter(otra -> !otra.getId().equals(idDeLaClienta))
                        .isPresent();
        if (emailDeOtraCuenta) {
            throw new ReglaDeNegocioException("El email ya está en uso.");
        }
    }

    private void copiarDatos(ClientaAdminDto datos, Usuario clienta) {
        clienta.setNombre(datos.getNombre());
        clienta.setApellidos(textoONulo(datos.getApellidos()));
        clienta.setEmail(datos.getEmail());
        clienta.setTelefono(datos.getTelefono());
        clienta.setNotas(textoONulo(datos.getNotas()));
    }

    private Usuario guardar(Usuario clienta) {
        try {
            return repositorioUsuario.saveAndFlush(clienta);
        } catch (DataIntegrityViolationException e) {
            // Otra cuenta ha tomado ese email entre la comprobación y el guardado.
            throw new ReglaDeNegocioException("El email ya está en uso.");
        }
    }

    private static String textoONulo(String texto) {
        return texto == null || texto.isBlank() ? null : texto.trim();
    }
    /** Sus citas (también las canceladas o pasadas) son el historial del salón: una clienta con citas no se borra. */
    public void deleteUsuario(Long id) {
        Usuario clienta = buscarClienta(id);
        if (repositorioCita.existsByClienteId(id)) {
            throw new ReglaDeNegocioException("No se puede borrar una clienta con citas.");
        }
        try {
            repositorioUsuario.delete(clienta);
        } catch (DataIntegrityViolationException e) {
            // Se le ha creado una cita entre la comprobación y el borrado.
            throw new ReglaDeNegocioException("No se puede borrar una clienta con citas.");
        }
    }

    /** Solo clientas: una administradora no se edita ni se borra desde la gestión de clientas (404, como si no existiera). */
    private Usuario buscarClienta(Long id) {
        return repositorioUsuario.findById(id)
                .filter(usuario -> usuario.getRole() == Role.USER)
                .orElseThrow(() -> new ResourceNotFoundException("Clienta no encontrada con id: " + id));
    }

    private ClientaAdminDto convertToClientaDto(Usuario usuario) {
        return ClientaAdminDto.builder()
                .id(usuario.getId())
                .nombre(usuario.getNombre())
                .apellidos(usuario.getApellidos())
                .email(usuario.getEmail())
                .telefono(usuario.getTelefono())
                .notas(usuario.getNotas())
                .tieneCuenta(usuario.getPassword() != null)
                .role(usuario.getRole())
                .build();
    }

    private UsuarioDto convertToDto(Usuario usuario) {
        return UsuarioDto.builder()
                .id(usuario.getId())
                .nombre(usuario.getNombre())
                .apellidos(usuario.getApellidos())
                .email(usuario.getEmail())
                .telefono(usuario.getTelefono())
                .role(usuario.getRole())
                .build();
    }
}
