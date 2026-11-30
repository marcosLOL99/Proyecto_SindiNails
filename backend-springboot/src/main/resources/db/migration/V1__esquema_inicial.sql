-- Esquema inicial de SindiNails: el que esperan las entidades JPA (Hibernate valida que coincida al arrancar,
-- spring.jpa.hibernate.ddl-auto=validate). Los tipos son los que Hibernate 6 usa en MySQL 8 para cada campo.
-- Los cambios de esquema van siempre en una migración nueva (V2, V3...): nunca se edita una ya aplicada.

CREATE TABLE usuarios (
    id        BIGINT       NOT NULL AUTO_INCREMENT,
    nombre    VARCHAR(255),
    apellidos VARCHAR(255),
    email     VARCHAR(255) NOT NULL,
    telefono  VARCHAR(255),
    password  VARCHAR(255),
    role      ENUM ('ADMIN', 'USER'),
    PRIMARY KEY (id),
    CONSTRAINT uk_usuarios_email UNIQUE (email)
) ENGINE = InnoDB;

CREATE TABLE tipo_servicio (
    id     BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(255),
    PRIMARY KEY (id)
) ENGINE = InnoDB;

CREATE TABLE servicio_local (
    id                  BIGINT    NOT NULL AUTO_INCREMENT,
    nombre              VARCHAR(255),
    descripcion         VARCHAR(255),
    precio              FLOAT(53) NOT NULL,
    duracion_en_minutos INTEGER   NOT NULL,
    tipo_servicio_id    BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT fk_servicio_local_tipo_servicio FOREIGN KEY (tipo_servicio_id) REFERENCES tipo_servicio (id)
) ENGINE = InnoDB;

CREATE TABLE trabajadores (
    id        BIGINT NOT NULL AUTO_INCREMENT,
    nombre    VARCHAR(255),
    apellidos VARCHAR(255),
    activo    BIT    NOT NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB;

CREATE TABLE turnos (
    id            BIGINT  NOT NULL AUTO_INCREMENT,
    trabajador_id BIGINT  NOT NULL,
    fecha         DATE    NOT NULL,
    hora_inicio   TIME(6) NOT NULL,
    hora_fin      TIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_turnos_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id)
) ENGINE = InnoDB;

-- Ausencias de una trabajadora (tipo TRABAJADOR, con trabajador_id) y bloqueos globales del salón (GLOBAL, sin él).
CREATE TABLE periodos_no_disponibles (
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    fecha_hora_inicio DATETIME(6)  NOT NULL,
    fecha_hora_fin    DATETIME(6)  NOT NULL,
    motivo            VARCHAR(255) NOT NULL,
    tipo              ENUM ('GLOBAL', 'TRABAJADOR') NOT NULL,
    trabajador_id     BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT fk_periodos_no_disponibles_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id)
) ENGINE = InnoDB;

CREATE TABLE citas (
    id                BIGINT      NOT NULL AUTO_INCREMENT,
    fecha_hora_inicio DATETIME(6),
    fecha_hora_fin    DATETIME(6),
    estado            ENUM ('CANCELADA', 'COMPLETADA', 'CONFIRMADA', 'PENDIENTE'),
    cliente_id        BIGINT      NOT NULL,
    trabajador_id     BIGINT      NOT NULL,
    servicio_id       BIGINT      NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_citas_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios (id),
    CONSTRAINT fk_citas_trabajador FOREIGN KEY (trabajador_id) REFERENCES trabajadores (id),
    CONSTRAINT fk_citas_servicio FOREIGN KEY (servicio_id) REFERENCES servicio_local (id)
) ENGINE = InnoDB;
