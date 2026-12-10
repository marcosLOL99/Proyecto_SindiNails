package com.SindiNails.backend.service;

import com.SindiNails.backend.dto.CreateUpdateServicioDto;
import com.SindiNails.backend.dto.CreateUpdateTipoServicioDto;
import com.SindiNails.backend.dto.ServicioAdminDto;
import com.SindiNails.backend.dto.ServicioDto;
import com.SindiNails.backend.dto.TipoServicioDto;
import com.SindiNails.backend.exception.ResourceNotFoundException;
import com.SindiNails.backend.model.ServicioLocal;
import com.SindiNails.backend.model.TipoServicio;
import com.SindiNails.backend.repository.RepositorioServicios;
import com.SindiNails.backend.repository.RepositorioTipoServicio;
import com.SindiNails.backend.exception.ReglaDeNegocioException;
import org.springframework.dao.DataIntegrityViolationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * El catálogo: servicios y categorías (tipos de servicio), con su orden. Lo público no enseña los servicios
 * ocultos; el panel los ve todos.
 */
@Service
@RequiredArgsConstructor
public class ServicioService {

    private final RepositorioServicios repositorioServicios;
    private final RepositorioTipoServicio repositorioTipoServicio;

    // ---------------------------------------------------------------- catálogo público

    /** El catálogo público (sin los ocultos), o solo los servicios de un tipo si se indica, en su orden. */
    public List<ServicioDto> getServicios(Long tipoServicioId) {
        var servicios = tipoServicioId != null
                ? repositorioServicios.findVisiblesDeTipoEnOrden(tipoServicioId)
                : repositorioServicios.findVisiblesEnOrden();
        return servicios.stream().map(ServicioDto::de).toList();
    }

    /** Un servicio del catálogo público: uno oculto no existe para las clientas (404). */
    public ServicioDto getServicio(Long id) {
        return repositorioServicios.findById(id)
                .filter(servicio -> !servicio.isOculto())
                .map(ServicioDto::de)
                .orElseThrow(() -> servicioNoEncontrado(id));
    }

    /** Las categorías, en su orden (también las que no tienen servicios). */
    public List<TipoServicioDto> getTiposServicio() {
        return repositorioTipoServicio.findAllByOrderByOrdenAscIdAsc().stream().map(TipoServicioDto::de).toList();
    }

    // ---------------------------------------------------------------- servicios (panel)

    /** Todo el catálogo, también los ocultos, en su orden. */
    public List<ServicioAdminDto> getServiciosDelPanel() {
        return repositorioServicios.findAllEnOrden().stream().map(ServicioAdminDto::de).toList();
    }

    /** Un servicio nuevo va el último de su categoría, y lo hacen todas las trabajadoras activas. */
    @Transactional
    public ServicioAdminDto createServicio(CreateUpdateServicioDto servicioDto) {
        TipoServicio tipoServicio = bloquearTipo(servicioDto.getTipoServicioId());
        ServicioLocal nuevoServicio = new ServicioLocal();
        nuevoServicio.setOrden(repositorioServicios.siguienteOrdenEn(tipoServicio.getId()));
        copiarDatos(servicioDto, nuevoServicio, tipoServicio);
        ServicioLocal guardado = repositorioServicios.save(nuevoServicio);
        repositorioServicios.darATodasLasActivas(guardado.getId());
        return ServicioAdminDto.de(guardado);
    }

    /** Sustituye todos sus datos. Si cambia de categoría, va el último de la nueva. */
    @Transactional
    public ServicioAdminDto updateServicio(Long id, CreateUpdateServicioDto servicioDto) {
        ServicioLocal servicioExistente = repositorioServicios.findById(id)
                .orElseThrow(() -> servicioNoEncontrado(id));
        TipoServicio tipoServicio = bloquearTipo(servicioDto.getTipoServicioId());
        boolean cambiaDeCategoria = servicioExistente.getTipoServicio() == null
                || !servicioExistente.getTipoServicio().getId().equals(tipoServicio.getId());
        if (cambiaDeCategoria) {
            servicioExistente.setOrden(repositorioServicios.siguienteOrdenEn(tipoServicio.getId()));
        }
        copiarDatos(servicioDto, servicioExistente, tipoServicio);
        return ServicioAdminDto.de(repositorioServicios.save(servicioExistente));
    }

    private static void copiarDatos(CreateUpdateServicioDto datos, ServicioLocal servicio, TipoServicio tipo) {
        servicio.setNombre(datos.getNombre());
        servicio.setDescripcion(datos.getDescripcion());
        servicio.setPrecio(datos.getPrecio());
        servicio.setDuracionEnMinutos(datos.getDuracionEnMinutos());
        servicio.setTipoServicio(tipo);
        servicio.setOculto(datos.isOculto());
    }

    public void deleteServicio(Long id) {
        if (!repositorioServicios.existsById(id)) {
            throw servicioNoEncontrado(id);
        }
        try {
            repositorioServicios.deleteById(id);
        } catch (DataIntegrityViolationException e) {
            // Sus citas (también las pasadas) son el historial del salón: la clave foránea impide borrarlo.
            throw new ReglaDeNegocioException("No se puede borrar un servicio con citas.");
        }
    }

    /**
     * Ordena los servicios de una categoría (también los ocultos). La lista tiene que traer exactamente sus
     * servicios, cada uno una vez: si no, la página tenía otra lista (409) y no se cambia nada.
     */
    @Transactional
    public List<ServicioAdminDto> ordenarServicios(Long tipoServicioId, List<Long> ids) {
        buscarTipo(tipoServicioId);
        Map<Long, ServicioLocal> porId = repositorioServicios.findByTipoServicioId(tipoServicioId).stream()
                .collect(Collectors.toMap(ServicioLocal::getId, Function.identity()));
        if (!esLaMismaLista(ids, porId.keySet())) {
            throw new ReglaDeNegocioException(
                    "La lista no coincide con los servicios de la categoría. Vuelve a cargar la página.");
        }
        for (int i = 0; i < ids.size(); i++) {
            porId.get(ids.get(i)).setOrden(i);
        }
        return ids.stream().map(porId::get).map(ServicioAdminDto::de).toList();
    }

    // ---------------------------------------------------------------- categorías (panel)

    /** Una categoría nueva va la última. */
    @Transactional
    public TipoServicioDto crearTipo(CreateUpdateTipoServicioDto datos) {
        TipoServicio tipo = new TipoServicio();
        tipo.setNombre(datos.getNombre());
        tipo.setOrden(repositorioTipoServicio.siguienteOrden());
        return TipoServicioDto.de(repositorioTipoServicio.save(tipo));
    }

    @Transactional
    public TipoServicioDto renombrarTipo(Long id, CreateUpdateTipoServicioDto datos) {
        TipoServicio tipo = buscarTipo(id);
        tipo.setNombre(datos.getNombre());
        return TipoServicioDto.de(tipo);
    }

    /** Solo una categoría vacía: sus servicios, aunque estén ocultos, no se quedan sin categoría. */
    public void borrarTipo(Long id) {
        buscarTipo(id);
        if (repositorioServicios.existsByTipoServicioId(id)) {
            throw new ReglaDeNegocioException("No se puede borrar una categoría con servicios.");
        }
        try {
            repositorioTipoServicio.deleteById(id);
        } catch (DataIntegrityViolationException e) {
            // Le han añadido un servicio mientras se borraba.
            throw new ReglaDeNegocioException("No se puede borrar una categoría con servicios.");
        }
    }

    /** Ordena todas las categorías. Como con los servicios, la lista tiene que traerlas todas, cada una una vez. */
    @Transactional
    public List<TipoServicioDto> ordenarTipos(List<Long> ids) {
        Map<Long, TipoServicio> porId = repositorioTipoServicio.findAll().stream()
                .collect(Collectors.toMap(TipoServicio::getId, Function.identity()));
        if (!esLaMismaLista(ids, porId.keySet())) {
            throw new ReglaDeNegocioException(
                    "La lista no coincide con las categorías actuales. Vuelve a cargar la página.");
        }
        for (int i = 0; i < ids.size(); i++) {
            porId.get(ids.get(i)).setOrden(i);
        }
        return ids.stream().map(porId::get).map(TipoServicioDto::de).toList();
    }

    /** Si la lista trae exactamente esos ids, cada uno una vez. */
    private static boolean esLaMismaLista(List<Long> ids, java.util.Set<Long> actuales) {
        return ids.size() == actuales.size() && new HashSet<>(ids).equals(actuales);
    }

    private TipoServicio buscarTipo(Long id) {
        return repositorioTipoServicio.findById(id)
                .orElseThrow(() -> tipoNoEncontrado(id));
    }

    /** La categoría a la que va un servicio, bloqueada: no se puede borrar hasta que el servicio se guarde. */
    private TipoServicio bloquearTipo(Long id) {
        return repositorioTipoServicio.findByIdBloqueando(id).orElseThrow(() -> tipoNoEncontrado(id));
    }

    private static ResourceNotFoundException tipoNoEncontrado(Long id) {
        return new ResourceNotFoundException("Tipo de servicio no encontrado con id: " + id);
    }

    private static ResourceNotFoundException servicioNoEncontrado(Long id) {
        return new ResourceNotFoundException("Servicio no encontrado con id: " + id);
    }
}
