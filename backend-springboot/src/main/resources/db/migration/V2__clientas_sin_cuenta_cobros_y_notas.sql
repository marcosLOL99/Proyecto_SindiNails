-- Panel de administración nuevo (Fase 8, paso 8.2).

-- Clientas sin cuenta: el salón las da de alta solo con nombre y teléfono, sin email ni contraseña
-- (el email sigue siendo único cuando lo hay: MySQL admite varios NULL en un UNIQUE).
-- Notas internas de cada clienta, que ella no ve.
ALTER TABLE usuarios
    MODIFY email VARCHAR(255) NULL,
    ADD COLUMN notas VARCHAR(2000);

-- Estado nuevo: la clienta no se presentó. Y el cobro de la cita: lo cobrado (puede no coincidir
-- con el precio del servicio), cómo y cuándo. Las tres columnas van juntas: o todas o ninguna.
ALTER TABLE citas
    MODIFY estado ENUM ('CANCELADA', 'COMPLETADA', 'CONFIRMADA', 'NO_PRESENTADA', 'PENDIENTE'),
    ADD COLUMN cobro_importe     DECIMAL(10, 2),
    ADD COLUMN cobro_metodo_pago ENUM ('BIZUM', 'EFECTIVO', 'TARJETA'),
    ADD COLUMN cobro_fecha_hora  DATETIME(6);
