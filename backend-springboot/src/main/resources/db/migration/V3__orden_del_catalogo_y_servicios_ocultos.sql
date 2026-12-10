-- Fase 9 (9.1): la dueña ordena las categorías y los servicios de cada una, y oculta servicios sin borrarlos.
-- El orden de partida es el de creación (el id), el que se veía hasta ahora.

ALTER TABLE tipo_servicio
    ADD COLUMN orden INTEGER NOT NULL DEFAULT 0;

UPDATE tipo_servicio SET orden = id;

ALTER TABLE servicio_local
    ADD COLUMN orden  INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN oculto BIT     NOT NULL DEFAULT 0;

UPDATE servicio_local SET orden = id;
