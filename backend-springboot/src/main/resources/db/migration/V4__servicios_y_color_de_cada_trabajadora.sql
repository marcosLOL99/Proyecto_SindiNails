-- Fase 9: qué servicios hace cada trabajadora y su color en la agenda.

-- Si se borra la trabajadora o el servicio, su fila aquí se va con ellos (un servicio sin citas se puede borrar).
CREATE TABLE trabajador_servicio (
    trabajador_id BIGINT NOT NULL,
    servicio_id   BIGINT NOT NULL,
    PRIMARY KEY (trabajador_id, servicio_id),
    CONSTRAINT fk_trabajador_servicio_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id) ON DELETE CASCADE,
    CONSTRAINT fk_trabajador_servicio_servicio FOREIGN KEY (servicio_id) REFERENCES servicio_local (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- Hasta ahora todas hacían todo: así siguen.
INSERT INTO trabajador_servicio (trabajador_id, servicio_id)
SELECT t.id, s.id FROM trabajadores t CROSS JOIN servicio_local s;

-- La paleta del salón (los tokens del frontend). Las que ya existen se reparten los colores por orden.
ALTER TABLE trabajadores
    ADD COLUMN color ENUM ('ROSA', 'CORAL', 'MOSTAZA', 'OLIVA', 'SALVIA', 'AGUA', 'LAVANDA', 'CIRUELA')
        NOT NULL DEFAULT 'ROSA';
UPDATE trabajadores
SET color = ELT(MOD(id - 1, 8) + 1, 'ROSA', 'CORAL', 'MOSTAZA', 'OLIVA', 'SALVIA', 'AGUA', 'LAVANDA', 'CIRUELA');
