-- Fase 9: el horario habitual de cada trabajadora (genera sus turnos 8 semanas por delante)
-- y los días cambiados a mano, que el horario habitual no toca.

CREATE TABLE horario_habitual (
    trabajador_id BIGINT  NOT NULL,
    dia           ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL,
    hora_inicio   TIME(6) NOT NULL,
    hora_fin      TIME(6) NOT NULL,
    PRIMARY KEY (trabajador_id, dia, hora_inicio),
    CONSTRAINT fk_horario_habitual_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE dias_cambiados (
    trabajador_id BIGINT NOT NULL,
    fecha         DATE   NOT NULL,
    PRIMARY KEY (trabajador_id, fecha),
    CONSTRAINT fk_dias_cambiados_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id) ON DELETE CASCADE
) ENGINE = InnoDB;
