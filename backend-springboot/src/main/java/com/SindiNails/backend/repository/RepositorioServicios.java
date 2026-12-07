package com.SindiNails.backend.repository;

import com.SindiNails.backend.model.ServicioLocal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

/** Los listados del catálogo salen por el orden de su categoría y, dentro de ella, por el del servicio. */
@Repository
public interface RepositorioServicios extends JpaRepository<ServicioLocal, Long> {

    String POR_ORDEN = " ORDER BY t.orden, t.id, s.orden, s.id";

    /** Todo el catálogo, también los ocultos (para el panel). */
    @Query("SELECT s FROM ServicioLocal s LEFT JOIN s.tipoServicio t" + POR_ORDEN)
    List<ServicioLocal> findAllEnOrden();

    /** El catálogo público: sin los ocultos. */
    @Query("SELECT s FROM ServicioLocal s LEFT JOIN s.tipoServicio t WHERE s.oculto = false" + POR_ORDEN)
    List<ServicioLocal> findVisiblesEnOrden();

    @Query("SELECT s FROM ServicioLocal s LEFT JOIN s.tipoServicio t WHERE s.oculto = false AND t.id = :tipoId" + POR_ORDEN)
    List<ServicioLocal> findVisiblesDeTipoEnOrden(@Param("tipoId") Long tipoServicioId);

    /** Los de una categoría, también los ocultos. */
    List<ServicioLocal> findByTipoServicioId(Long tipoServicioId);

    boolean existsByTipoServicioId(Long tipoServicioId);

    /** La posición siguiente a la última de la categoría (0 si no tiene servicios). */
    @Query("SELECT COALESCE(MAX(s.orden), -1) + 1 FROM ServicioLocal s WHERE s.tipoServicio.id = :tipoId")
    int siguienteOrdenEn(@Param("tipoId") Long tipoServicioId);
}
