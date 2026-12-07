package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.CitaDto;
import com.SindiNails.backend.dto.ClientaAdminDto;
import com.SindiNails.backend.dto.FichaDeClientaDto;
import com.SindiNails.backend.dto.EditarUsuarioDto;
import com.SindiNails.backend.dto.UsuarioDto;
import com.SindiNails.backend.exception.PeticionNoValidaException;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.Cita;
import com.SindiNails.backend.model.EstadoCita;
import com.SindiNails.backend.model.Role;
import com.SindiNails.backend.model.Usuario;
import com.SindiNails.backend.repository.RepositorioCita;
import com.SindiNails.backend.repository.RepositorioUsuario;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final RepositorioUsuario repositorioUsuario;
    private final RepositorioCita repositorioCita;
    private final Clock clock;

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

    /** Todas las clientas, cada una con su última visita (una sola consulta para todas). */
    @Transactional(readOnly = true)
    public List<ClientaAdminDto> getAllClientes() {
        Map<Long, LocalDateTime> ultimasVisitas = repositorioCita.findUltimasVisitas(LocalDateTime.now(clock)).stream()
                .collect(Collectors.toMap(fila -> (Long) fila[0], fila -> (LocalDateTime) fila[1]));
        return repositorioUsuario.findAllByRole(Role.USER).stream()
                .map(clienta -> conUltimaVisita(convertToClientaDto(clienta), ultimasVisitas.get(clienta.getId())))
                .collect(Collectors.toList());
    }

    /** La ficha de una clienta: sus datos, el resumen de sus citas (sumado aquí, con BigDecimal) y todas sus citas. */
    @Transactional(readOnly = true)
    public FichaDeClientaDto getFicha(Long id) {
        Usuario clienta = buscarClienta(id);
        List<Cita> suyas = repositorioCita.findByClienteIdOrderByFechaHoraInicioDesc(id);
        LocalDateTime ahora = LocalDateTime.now(clock);
        List<Cita> visitas = suyas.stream().filter(cita -> esVisita(cita, ahora)).toList();
        BigDecimal gastado = suyas.stream().filter(cita -> cita.getCobro() != null)
                .map(cita -> cita.getCobro().getImporte()).reduce(BigDecimal.ZERO, BigDecimal::add);
        LocalDateTime ultimaVisita = visitas.stream().map(Cita::getFechaHoraInicio)
                .max(LocalDateTime::compareTo).orElse(null);
        return new FichaDeClientaDto(conUltimaVisita(convertToClientaDto(clienta), ultimaVisita), gastado,
                visitas.size(), contar(suyas, EstadoCita.NO_PRESENTADA), contar(suyas, EstadoCita.CANCELADA),
                suyas.stream().map(CitaDto::de).toList());
    }

    /** Una visita es una cita completada que ya ha empezado (cobrar por adelantado no la convierte en visita). */
    private static boolean esVisita(Cita cita, LocalDateTime ahora) {
        return cita.getEstado() == EstadoCita.COMPLETADA && !cita.getFechaHoraInicio().isAfter(ahora);
    }

    private static long contar(List<Cita> citas, EstadoCita estado) {
        return citas.stream().filter(cita -> cita.getEstado() == estado).count();
    }

    private static ClientaAdminDto conUltimaVisita(ClientaAdminDto clienta, LocalDateTime ultimaVisita) {
        clienta.setUltimaVisita(ultimaVisita);
        return clienta;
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
