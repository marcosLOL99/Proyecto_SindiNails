package com.SindiNails.backend.repository;

import com.SindiNails.backend.model.TipoServicio;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RepositorioTipoServicio extends JpaRepository<TipoServicio, Long> {

    List<TipoServicio> findAllByOrderByOrdenAscIdAsc();

    /**
     * Carga la categoría bloqueando su fila (SELECT ... FOR UPDATE) hasta que acabe la transacción: así no se
     * borra mientras se le añade un servicio (el servicio llegaría a una categoría que ya no existe).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM TipoServicio t WHERE t.id = :id")
    Optional<TipoServicio> findByIdBloqueando(@Param("id") Long id);

    /** La posición siguiente a la última categoría (0 si no hay ninguna). */
    @Query("SELECT COALESCE(MAX(t.orden), -1) + 1 FROM TipoServicio t")
    int siguienteOrden();
}
