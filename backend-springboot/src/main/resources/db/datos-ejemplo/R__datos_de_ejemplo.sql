-- DATOS DE EJEMPLO PARA DESARROLLO LOCAL. Nunca en producción.
--
-- Solo se cargan con app.datos-de-ejemplo=true (DATOS_DE_EJEMPLO=true en el .env; ver DatosDeEjemploConfig).
-- Es una migración repetible de Flyway (R__): se aplica después de las del esquema (db/migration), contra el
-- esquema más reciente, y otra vez si este archivo cambia. Por eso es idempotente: ids fijos y
-- ON DUPLICATE KEY UPDATE id = id (lo que ya existe no se toca ni se duplica).
-- Si cambia el esquema, este archivo se actualiza en el mismo commit que la migración.
--
-- Contraseña de todas las cuentas: sindinails (solo para desarrollo).
--   admin@sindinails.local (ADMIN), laura@sindinails.local y marta@sindinails.local (clientas).
-- Rocío no tiene cuenta (el salón la dio de alta sin email; no puede entrar en la web).
-- Las fechas son relativas al día de la primera carga: para empezar de cero, docker compose down -v.
-- CURDATE() es el día en la zona de MySQL (UTC en docker), no la del salón: cargados cerca de medianoche, los
-- turnos y las citas pueden quedar un día antes de lo esperado. Para datos de desarrollo no importa.
-- Se cargan sobre una base de datos nueva: con filas ya creadas, los ids fijos que coincidan no se tocan.

-- ---------------------------------------------------------------- catálogo (el del salón)

INSERT INTO tipo_servicio (id, nombre) VALUES
(1, 'Manicura'),
(2, 'Pedicura'),
(3, 'Tratamiento Facial'),
(4, 'Depilación'),
(5, 'Pestañas'),
(6, 'Cejas')
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO servicio_local (id, descripcion, duracion_en_minutos, nombre, precio, tipo_servicio_id) VALUES
(1, 'Corrige imperfecciones y fortalece la uña natural con base rubber para un acabado perfecto.', 60, 'Nivelación de uñas / Base Rubber', 25.5, 1),
(2, 'Manicura completa con esmalte de larga duración y secado inmediato.', 45, 'Esmaltado semipermanente', 20, 1),
(3, 'Cuidado clásico de uñas: limado, tratamiento de cutículas y esmaltado tradicional.', 35, 'Manicura tradicional', 14, 1),
(4, 'Eliminación cuidadosa y rápida del esmalte semipermanente, preparando la uña.', 10, 'Retirar semipermanente', 5, 1),
(5, 'Proceso seguro para retirar construcciones de uñas artificiales sin dañar la uña natural.', 15, 'Retirar uñas acrílicas / gel / acrigel', 9, 1),
(6, 'Servicio exprés de limado y esmaltado tradicional para un retoque rápido.', 15, 'Limar y pintar', 8, 1),
(7, 'Arreglo de una uña construida (acrílico o acrigel) que se haya roto o dañado.', 10, 'Reparación de uña acrílica / acrigel', 5, 1),
(8, 'Arreglo de una uña de gel que se haya roto o dañado.', 10, 'Reparación uña gel', 5, 1),
(9, 'Construcción de uñas artificiales con gel para mayor longitud y resistencia, con acabado natural.', 105, 'Uñas de gel', 39, 1),
(10, 'Mantenimiento de uñas de gel para cubrir el crecimiento natural y renovar el diseño.', 75, 'Relleno uñas de gel', 29, 1),
(11, 'Eliminación segura de la base rubber, protegiendo la uña natural.', 10, 'Retirar nivelación base Rubber', 6, 1),
(12, 'Construcción de uñas con acrílico o acrigel para una máxima durabilidad y longitud.', 105, 'Uñas acrílicas / acrigel', 39.5, 1),
(13, 'Mantenimiento de uñas de acrílico o acrigel para cubrir el crecimiento.', 75, 'Relleno acrílicas / acrigel', 29, 1),
(14, 'Tratamiento especializado para reconstruir y mejorar la apariencia de uñas mordidas.', 90, 'Reconstrucción uñas mordidas', 37, 1),
(15, 'Protocolo facial diseñado para reducir la hiperpigmentación y unificar el tono de la piel.', 60, 'Tratamiento facial antimanchas', 55.5, 3),
(16, 'Limpieza profunda para eliminar impurezas, puntos negros y regular el exceso de sebo.', 75, 'Limpieza facial purificante', 52, 3),
(17, 'Tratamiento intensivo con efecto tensor y regenerador para atenuar líneas de expresión.', 60, 'Tratamiento facial regenerador (efecto botox)', 55, 3),
(18, 'Tratamiento enfocado en mejorar la elasticidad y firmeza de la piel del rostro y cuello.', 60, 'Tratamiento facial reafirmante', 52.5, 3),
(19, 'Aporta luminosidad e hidratación intensiva a pieles apagadas o cansadas.', 60, 'Tratamiento facial revitalizante', 49.5, 3),
(20, 'Servicio exprés de limado y esmaltado tradicional para pies.', 20, 'Limar y pintar esmalte normal pies', 13, 2),
(21, 'Servicio exprés de limado y esmaltado semipermanente para pies.', 20, 'Limar y pintar semipermanente pies', 17, 2),
(22, 'Experiencia completa de pedicura con exfoliación, hidratación profunda y esmaltado tradicional.', 75, 'Pedicura spa esmalte normal', 35, 2),
(23, 'La pedicura spa completa con la durabilidad del esmaltado semipermanente.', 90, 'Pedicura spa esmalte semipermanente', 45, 2),
(24, 'Cuidado esencial de los pies: limado, cutículas, durezas leves y esmaltado tradicional.', 45, 'Pedicura tradicional', 22, 2),
(25, 'Pedicura completa con esmaltado semipermanente para un acabado perfecto y duradero.', 60, 'Pedicura semipermanente', 32, 2),
(26, 'Eliminación rápida y eficaz del vello visible de la nariz con cera.', 5, 'Depilación nariz (cera)', 4, 4),
(27, 'Diseño y depilación de cejas de alta precisión utilizando la técnica ancestral del hilo.', 15, 'Depilación cejas con hilo', 7.5, 4),
(28, 'Servicio completo de diseño con hilo más tinte para definir y potenciar la mirada.', 30, 'Depilación cejas con hilo y tinte', 13, 4),
(29, 'Diseño y depilación de cejas tradicional con cera.', 10, 'Depilación cejas con cera', 5.5, 4),
(30, 'Eliminación precisa del vello del labio superior con hilo.', 10, 'Depilación labio superior con hilo', 6.5, 4),
(31, 'Eliminación del vello del labio superior con cera.', 10, 'Depilación labio superior con cera', 5, 4),
(32, 'Depilación de precisión para la zona del labio superior y la barbilla con hilo.', 10, 'Depilación labio y barbilla con hilo', 9, 4),
(33, 'Depilación con cera de la zona del labio superior y la barbilla.', 10, 'Depilación labio y barbilla con cera', 7, 4),
(34, 'Aplicación de extensiones individuales, una a una, para un efecto natural y elegante.', 120, 'Extensiones de pestañas pelo a pelo (1ª puesta)', 65, 5),
(35, 'Aplicación de abanicos de extensiones ligeras para un efecto de mayor densidad y volumen.', 120, 'Extensiones de pestañas volumen (1ª puesta)', 75, 5),
(36, 'Mantenimiento de extensiones pelo a pelo tras 2 semanas desde la puesta.', 80, 'Relleno pestañas pelo a pelo (2 semanas)', 35, 5),
(37, 'Mantenimiento de extensiones pelo a pelo tras 3 semanas desde la puesta.', 95, 'Relleno pestañas pelo a pelo (3 semanas)', 45, 5),
(38, 'Mantenimiento de extensiones de volumen tras 2 semanas desde la puesta.', 85, 'Relleno pestañas volumen (2 semanas)', 38, 5),
(39, 'Mantenimiento de extensiones de volumen tras 3 semanas desde la puesta.', 95, 'Relleno pestañas volumen (3 semanas)', 48, 5),
(40, 'Tratamiento que riza y eleva la pestaña natural desde la raíz, abriendo la mirada.', 45, 'Lifting de pestañas', 29, 5),
(41, 'Lifting de pestañas combinado con tinte para oscurecerlas y potenciar el efecto.', 60, 'Lifting de pestañas con tinte', 35, 5),
(42, 'Aplicación de tinte específico para cejas, aportando color y definición.', 15, 'Tinte de cejas', 8, 6),
(43, 'Diseño y tinte de cejas con henna, que colorea el vello y sombrea la piel para un efecto maquillaje.', 45, 'Henna', 19, 6)
ON DUPLICATE KEY UPDATE id = id;

-- ---------------------------------------------------------------- personas (inventadas)

INSERT INTO usuarios (id, nombre, apellidos, email, telefono, password, role) VALUES
(1, 'Admin', 'Salón', 'admin@sindinails.local', '600000001', '$2a$10$oSi5AY9ezgd1s5DVY6usBurHSTE1DY4249LxMHpN82hZfJD0Zj01a', 'ADMIN'),
(2, 'Laura', 'Pérez', 'laura@sindinails.local', '600000002', '$2a$10$oSi5AY9ezgd1s5DVY6usBurHSTE1DY4249LxMHpN82hZfJD0Zj01a', 'USER'),
(3, 'Marta', 'Ruiz', 'marta@sindinails.local', '600000003', '$2a$10$oSi5AY9ezgd1s5DVY6usBurHSTE1DY4249LxMHpN82hZfJD0Zj01a', 'USER')
ON DUPLICATE KEY UPDATE id = id;

-- Una clienta sin cuenta, con notas internas del salón.
INSERT INTO usuarios (id, nombre, apellidos, email, telefono, password, role, notas) VALUES
(4, 'Rocío', 'Sánchez', NULL, '600000004', NULL, 'USER', 'Pide cita por teléfono. Alérgica al látex.')
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO trabajadores (id, nombre, apellidos, activo, color) VALUES
(1, 'Sindi', 'García', b'1', 'ROSA'),
(2, 'Ana', 'López', b'1', 'SALVIA'),
(3, 'Lucía', 'Martín', b'0', 'LAVANDA')
ON DUPLICATE KEY UPDATE id = id;

-- Qué servicios hace cada una: Sindi y Lucía, todos; Ana, todos menos los de pedicura (tipo 2).
INSERT INTO trabajador_servicio (trabajador_id, servicio_id)
SELECT t.id, s.id FROM trabajadores t CROSS JOIN servicio_local s
WHERE t.id IN (1, 3) OR (t.id = 2 AND s.tipo_servicio_id <> 2)
ON DUPLICATE KEY UPDATE trabajador_id = trabajador_id;

-- ---------------------------------------------------------------- turnos: Sindi y Ana, de lunes a sábado

-- Los 14 días siguientes a la primera carga (hoy incluido), mañana de 10 a 14 y tarde de 16 a 20; el domingo cierra.
-- id = trabajadora * 1000 + día * 10 + franja, para que volver a cargar no los duplique.
INSERT INTO turnos (id, trabajador_id, fecha, hora_inicio, hora_fin)
WITH RECURSIVE dias (n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM dias WHERE n < 13)
SELECT trabajadoras.id * 1000 + dias.n * 10 + franjas.k, trabajadoras.id, CURDATE() + INTERVAL dias.n DAY,
       franjas.inicio, franjas.fin
FROM dias
CROSS JOIN (SELECT 1 AS id UNION ALL SELECT 2) AS trabajadoras
CROSS JOIN (SELECT 0 AS k, TIME '10:00' AS inicio, TIME '14:00' AS fin
            UNION ALL SELECT 1, TIME '16:00', TIME '20:00') AS franjas
WHERE DAYOFWEEK(CURDATE() + INTERVAL dias.n DAY) <> 1
ON DUPLICATE KEY UPDATE id = turnos.id;

-- Su horario habitual (Fase 9), el mismo: al arrancar, el backend completa los turnos hasta 8 semanas por delante.
INSERT INTO horario_habitual (trabajador_id, dia, hora_inicio, hora_fin)
SELECT trabajadoras.id, dias.dia, franjas.inicio, franjas.fin
FROM (SELECT 1 AS id UNION ALL SELECT 2) AS trabajadoras
CROSS JOIN (SELECT 'MONDAY' AS dia UNION ALL SELECT 'TUESDAY' UNION ALL SELECT 'WEDNESDAY' UNION ALL SELECT 'THURSDAY'
            UNION ALL SELECT 'FRIDAY' UNION ALL SELECT 'SATURDAY') AS dias
CROSS JOIN (SELECT TIME '10:00' AS inicio, TIME '14:00' AS fin UNION ALL SELECT TIME '16:00', TIME '20:00') AS franjas
WHERE TRUE -- sin él, MySQL lee el ON de abajo como el del CROSS JOIN
ON DUPLICATE KEY UPDATE hora_fin = horario_habitual.hora_fin;

-- ---------------------------------------------------------------- una ausencia y unas citas

-- El primer día laborable a partir de pasado mañana (si cae en domingo, el lunes).
SET @dia_cita = CURDATE() + INTERVAL (2 + (DAYOFWEEK(CURDATE() + INTERVAL 2 DAY) = 1)) DAY;

-- Ana no está la mañana de ese día.
INSERT INTO periodos_no_disponibles (id, trabajador_id, tipo, motivo, fecha_hora_inicio, fecha_hora_fin) VALUES
(1, 2, 'TRABAJADOR', 'Formación', TIMESTAMP(@dia_cita, '10:00'), TIMESTAMP(@dia_cita, '14:00'))
ON DUPLICATE KEY UPDATE id = id;

-- Laura: una cita confirmada con Sindi (semipermanente, 45 min), una pasada completada y una cancelada.
-- Marta: una cita confirmada por la tarde.
INSERT INTO citas (id, cliente_id, trabajador_id, servicio_id, estado, fecha_hora_inicio, fecha_hora_fin) VALUES
(1, 2, 1, 2, 'CONFIRMADA', TIMESTAMP(@dia_cita, '10:00'), TIMESTAMP(@dia_cita, '10:45')),
(2, 2, 2, 3, 'COMPLETADA', TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '11:00'), TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '11:35')),
(3, 2, 1, 22, 'CANCELADA', TIMESTAMP(@dia_cita, '16:00'), TIMESTAMP(@dia_cita, '17:15')),
(4, 3, 1, 9, 'CONFIRMADA', TIMESTAMP(@dia_cita, '17:30'), TIMESTAMP(@dia_cita, '19:15'))
ON DUPLICATE KEY UPDATE id = id;

-- Rocío: una cita pasada, cobrada en efectivo. Marta: una pasada a la que no vino.
INSERT INTO citas (id, cliente_id, trabajador_id, servicio_id, estado, fecha_hora_inicio, fecha_hora_fin,
                   cobro_importe, cobro_metodo_pago, cobro_fecha_hora) VALUES
(5, 4, 1, 3, 'COMPLETADA', TIMESTAMP(CURDATE() - INTERVAL 3 DAY, '12:00'), TIMESTAMP(CURDATE() - INTERVAL 3 DAY, '12:35'),
 14.00, 'EFECTIVO', TIMESTAMP(CURDATE() - INTERVAL 3 DAY, '12:40')),
(6, 3, 2, 25, 'NO_PRESENTADA', TIMESTAMP(CURDATE() - INTERVAL 2 DAY, '17:00'), TIMESTAMP(CURDATE() - INTERVAL 2 DAY, '18:00'),
 NULL, NULL, NULL)
ON DUPLICATE KEY UPDATE id = id;
