package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.CreateUpdateTrabajadorDto;
import com.SindiNails.backend.dto.TrabajadorAdminDto;
import com.SindiNails.backend.dto.TrabajadorDto;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.Trabajador;
import com.SindiNails.backend.repository.RepositorioServicios;
import com.SindiNails.backend.repository.RepositorioTrabajador;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TrabajadorService {

    private final RepositorioTrabajador repositorioTrabajador;
    private final RepositorioServicios repositorioServicios;

    /** Las trabajadoras con las que se puede reservar; con un servicio, solo las que lo hacen. */
    public List<TrabajadorDto> getTrabajadoresActivos(Long servicioId) {
        List<Trabajador> trabajadores = servicioId == null
                ? repositorioTrabajador.findAllByActivoTrue()
                : repositorioTrabajador.findAllByActivoTrueAndServicios_Id(servicioId);
        return trabajadores.stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<TrabajadorAdminDto> getAllTrabajadores() {
        return repositorioTrabajador.findAll().stream().map(TrabajadorAdminDto::de).toList();
    }

    @Transactional
    public TrabajadorAdminDto createTrabajador(CreateUpdateTrabajadorDto trabajadorDto) {
        Trabajador nuevoTrabajador = new Trabajador();
        copiarDatos(trabajadorDto, nuevoTrabajador);
        return TrabajadorAdminDto.de(repositorioTrabajador.save(nuevoTrabajador));
    }

    /**
     * Sustituye todos sus datos, también los servicios que hace. Bloquea a la trabajadora, como una reserva: una
     * reserva a la vez ve sus servicios de antes o los de después, nunca a medias.
     */
    @Transactional
    public TrabajadorAdminDto updateTrabajador(Long id, CreateUpdateTrabajadorDto trabajadorDto) {
        Trabajador trabajadorExistente = repositorioTrabajador.findByIdBloqueando(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trabajador no encontrado con id: " + id));
        copiarDatos(trabajadorDto, trabajadorExistente);
        return TrabajadorAdminDto.de(repositorioTrabajador.save(trabajadorExistente));
    }

    private void copiarDatos(CreateUpdateTrabajadorDto datos, Trabajador trabajador) {
        trabajador.setNombre(datos.getNombre());
        trabajador.setApellidos(datos.getApellidos());
        trabajador.setActivo(datos.getActivo());
        trabajador.setColor(datos.getColor());
        trabajador.setServicios(new HashSet<>(buscarServicios(datos.getServicios())));
    }

    /**
     * Los servicios de la lista, bloqueados hasta guardar (un borrado a la vez espera, o ya no están): si alguno
     * no existe, 404 (con el primero que falte) y no se cambia nada.
     */
    private List<ServicioLocal> buscarServicios(List<Long> ids) {
        Map<Long, ServicioLocal> porId = repositorioServicios.findAllByIdBloqueando(ids).stream()
                .collect(Collectors.toMap(ServicioLocal::getId, Function.identity()));
        ids.stream().filter(id -> !porId.containsKey(id)).findFirst().ifPresent(id -> {
            throw new ResourceNotFoundException("Servicio no encontrado con id: " + id);
        });
        return List.copyOf(porId.values());
    }

    @Transactional
    public void deleteTrabajador(Long id) {
        Trabajador trabajador = repositorioTrabajador.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trabajador no encontrado con id: " + id));

        trabajador.setActivo(false);
        repositorioTrabajador.save(trabajador);
    }

    private TrabajadorDto convertToDto(Trabajador trabajador) {
        return TrabajadorDto.builder()
                .id(trabajador.getId())
                .nombre(trabajador.getNombre())
                .apellidos(trabajador.getApellidos())
                .build();
    }
}
