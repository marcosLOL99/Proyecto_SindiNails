# CLAUDE.md — backend (SindiNails)

Complementa el `CLAUDE.md` de la raíz (peligros, comandos, skills, convenciones y Git siguen allí).

## Reglas de negocio de las citas (`CitaService`)

Fijadas por tests permanentes en `CitaServiceTest` (reloj congelado con `RelojFijo`). "Ahora" es la hora del salón: el `Clock` de `ClockConfig` usa `app.zona-horaria` (`Europe/Madrid`), no la zona del sistema (en docker la JVM está en UTC). Citas y turnos se guardan como hora local del salón. Los bugs S1–S7 encontrados al caracterizar en la Fase 1 se corrigieron así:

- **Reservar o mover una cita** (también la administración): no en el pasado; trabajadora activa; la cita entera dentro de uno de sus turnos de ese día; sin pisar ausencias de la trabajadora ni bloqueos globales; sin solaparse con otra cita no cancelada. No hace falta empezar en un cuarto de hora. Una cita cancelada no se puede mover. **Excepción:** si la administración edita una cita **que ya ha empezado** sin cambiar su hora de inicio (corregir servicio o trabajadora), no se aplican las reglas de horario (pasado, activa, turno, ausencias), así se pueden corregir citas pasadas. Una cita futura cumple siempre esas reglas, aunque mantenga la hora (Fase 3). El solape con otras citas se comprueba siempre.
- **Citas que ocupan su hueco**: todas menos las canceladas y las «No vino» (desde la Fase 9, una cita «No vino» deja libre su hueco para otra clienta; la agenda la sigue mostrando). Es lo que cuenta en los huecos, al reservar o mover y en los días no disponibles (`RepositorioCita.findCitasSolapadas`).
- **Huecos libres**: cada 15 minutos dentro de los turnos, ordenados por hora, sin pisar citas que ocupan su hueco, ausencias de la trabajadora ni bloqueos globales; nunca huecos que ya han pasado; ninguno para una trabajadora inactiva; con turnos que acaban cerca de medianoche, solo huecos que terminan ese mismo día (antes el cálculo daba la vuelta a las 00:00 y no terminaba nunca).
- **Cancelar** (clienta): solo la dueña (a otra clienta se le responde 404, como si la cita no existiera, para no revelar qué citas existen), con 12 horas o más de antelación (justo 12 h vale); no una cita ya cancelada, ya cobrada (desde la Fase 8: se puede cobrar por adelantado) ni una que ya ha pasado (cada caso con su mensaje).
- **Días no disponibles**: de la rejilla de 42 días (desde el lunes de la semana del día 1), los pasados y los que no tienen ningún hueco para el servicio. Mes del 1 al 12 y año del 1 al 9998 (400; la rejilla de diciembre de 9999 llegaría a 10000, que MySQL no admite). El mismo límite de año vale para los huecos y para reservar o mover una cita (las consultas de un día llegan al comienzo del siguiente). Una trabajadora o un servicio que no existen responden 404 también en un mes ya pasado.
- **Listados**: las citas de la clienta y todas las citas, de la más reciente a la más antigua, con cualquier estado.

## Clientas, cobros y «No se presentó» (Fase 8)

Fijadas por `ClientasSinCuentaApiTest`, `CobrosApiTest` y `ClientasAdminApiTest`:

- **Clientas sin cuenta**: el salón da de alta a una clienta (`POST /api/admin/clientes`) solo con nombre y teléfono; apellidos, email y notas son opcionales. Se guarda en `usuarios` con rol `USER` y **sin contraseña**, así que no puede iniciar sesión (401). Un email vacío o con espacios es "sin email" (`ClientaAdminDto.setEmail` lo deja nulo antes de validar), y varias clientas sin email no chocan en el `UNIQUE` (MySQL admite varios `NULL`). A una clienta **con** cuenta no se le puede quitar el email (400): es con lo que entra.
- **Registro sobre una ficha**: si alguien se registra en la web con el email de una clienta sin cuenta, el registro **completa esa ficha** (contraseña, nombre, apellidos y teléfono) en vez de crear otra, y conserva su historial. Con el email de una cuenta que ya tiene contraseña sigue siendo 409. No se enlaza por teléfono.
- **Notas internas** (`usuarios.notas`, hasta 2000 caracteres): solo en la gestión de clientas (`ClientaAdminDto`, que también dice `tieneCuenta`). Nunca salen por `/api/users/me` (`UsuarioDto`). La edición (`PUT`) sustituye todos los campos: sin `notas` en el cuerpo, se borran.
- El email libre se comprueba **antes** de cambiar la entidad: con un cambio pendiente, la consulta lo volcaría a la base de datos y el `UNIQUE` saltaría como 500.
- **Ficha de la clienta** (`GET /api/admin/clientes/{id}/ficha`): sus datos, lo gastado (la suma de sus cobros, con `BigDecimal`), sus **visitas** (citas `COMPLETADA` que ya han empezado: cobradas, o completadas antes de que hubiera cobros; una cobrada por adelantado aún no cuenta), las veces que no vino, sus citas canceladas y todas sus citas, de la más nueva a la más antigua. La lista (`GET /api/admin/clientes`) y la ficha dicen la **última visita** (`ultimaVisita`, el comienzo de su última visita; nula si nunca ha venido), con una sola consulta agrupada para toda la lista. Una administradora no tiene ficha (404). Fijado en `FichaDeClientaApiTest`.
- **Cobrar** (`POST /api/admin/citas/{id}/cobro`, `{importe, metodoPago}`): guarda lo cobrado (puede no coincidir con el precio; 0 vale; ni negativo ni más de dos decimales), el método (`EFECTIVO`, `TARJETA`, `BIZUM`) y la hora del salón, y deja la cita `COMPLETADA`. Se puede cobrar antes de que empiece. No se cobra una cita cancelada, una a la que la clienta no vino ni una ya cobrada (409). Una completada sin cobro (de antes de la Fase 8) sí. El cobro va en `CitaDto.cobro` (nulo si no hay), también en las citas de la clienta.
- **No se presentó** (`PATCH /api/admin/citas/{id}/no-presentada`): estado `NO_PRESENTADA`, solo cuando la cita ya ha empezado y nunca en una cancelada, cobrada o ya marcada (409, cada caso con su mensaje).
- **Deshacer** (errores del salón): anular un cobro (`DELETE /api/admin/citas/{id}/cobro`) y deshacer «No vino» (`DELETE /api/admin/citas/{id}/no-presentada`) dejan la cita `CONFIRMADA` (y sin cobro); después se puede volver a cobrar. Sin cobro, o sin «No vino», 409. Deshacer «No vino» tampoco se puede si otra cita de la trabajadora ocupa ya ese hueco (409 «No se puede deshacer: otra cita ocupa ya ese horario.»); bloquea a la trabajadora como una reserva, en `READ COMMITTED` (lee la cita antes de saber a quién bloquear), así que una reserva a la vez en ese hueco no se cuela (Fase 9; fijado en `DeshacerCobroYNoVinoApiTest` y `ReservasCruzadasTest`).
- **Caja del día** (`GET /api/admin/caja?dia=…`, año del 1 al 9998): las citas cobradas ese día **por la hora del cobro** (no la de la cita), en el orden en que se cobraron; los totales por método (los tres, aunque sumen cero) y el total, sumados con `BigDecimal` en el backend; y **por cobrar**: las citas de ese día (de las 00:00 a las 00:00 del siguiente, sin incluirlo) que ya han empezado, sin cobro, ni canceladas ni «No vino». Fijado en `CajaApiTest`.
- **Cancelar desde el salón** (`PATCH /api/admin/citas/{id}/cancelar`): sin la regla de las 12 horas de las clientas, pero no una cita ya empezada, ya cancelada o cobrada (409). La cita queda en el historial; borrarla (`DELETE`) se queda para los errores. Fijado en `CancelarDesdeElSalonApiTest`.
- **Agenda** (`GET /api/admin/agenda?desde=…&hasta=…`, los dos días incluidos, como mucho 31; año del 1 al 9998): en una respuesta, las trabajadoras activas y las inactivas con citas esos días, los turnos, las ausencias y los cierres del salón que tocan esos días, y las citas **sin cancelar** (también las que empiezan el día anterior y acaban dentro), por hora. Para mover una cita, `GET /api/admin/citas/{id}/horas-libres?trabajadorId=…&servicioId=…&fecha=…` da las horas libres sin contar esa cita (no se solapa consigo misma, como al guardar el cambio; fijado en `HorasParaMoverApiTest`). Cada cita lleva el teléfono de la clienta (`CitaDto.cliente.telefono`, también en las citas de la clienta). Fijado en `AgendaApiTest`.

## Catálogo: categorías, orden y servicios ocultos (`ServicioService`, Fase 9)

Fijadas por `CategoriasDeServiciosApiTest`, `ServiciosOcultosApiTest` y `CatalogoServiciosApiTest`:

- **Orden**: categorías (`tipo_servicio.orden`) y servicios dentro de cada una (`servicio_local.orden`), por orden y después por id (migración `V3`). El catálogo público y el del panel salen en ese orden. Una categoría o un servicio nuevos van los últimos; un servicio que cambia de categoría, el último de la nueva.
- **Ordenar** (`PUT /api/admin/tiposervicios/orden` y `PUT /api/admin/tiposervicios/{id}/servicios/orden`, con la lista de ids): la lista tiene que traer exactamente todas las categorías (o todos los servicios de la categoría, también los ocultos), cada una una vez; si no, 409 «… Vuelve a cargar la página.» y no cambia nada.
- **Categorías** (`/api/admin/tiposervicios`): crear y renombrar (nombre obligatorio, hasta 255 caracteres; 400). Solo se borra una categoría vacía (409, también si se le añade un servicio mientras se borra). Crear un servicio, o moverlo a otra categoría, bloquea la fila de la categoría (`findByIdBloqueando`): un borrado a la vez espera y da 409, o el servicio da 404 si la categoría ya se borró; nunca 500.
- **Servicios ocultos** (`oculto`): no salen en el catálogo público (`/api/servicios`, y `/api/servicios/{id}` da 404) y una clienta no los puede reservar (409 «Este servicio no se puede reservar.»). La administración los ve en `GET /api/admin/servicios` (`ServicioAdminDto`, con `oculto`) y puede dar citas con ellos. La edición (`PUT`) sustituye todos los campos: sin `oculto`, queda visible.
- Nombre y descripción de un servicio, hasta 255 caracteres (400 con su mensaje, no el 500 de MySQL).

## Equipo: qué servicios hace cada trabajadora y su color (`TrabajadorService`, Fase 9)

Fijadas por `ServiciosDeLaTrabajadoraApiTest` y `TrabajadorasAdminApiTest`:

- **Servicios de cada trabajadora** (tabla `trabajador_servicio`, migración `V4`; las que ya existían empezaron haciendo todo). Lo nuevo es para todas: un servicio creado por la API lo hacen todas las trabajadoras **activas** (`RepositorioServicios.darATodasLasActivas`). Una trabajadora nueva hace lo que diga su lista (el panel marca todos por defecto). Borrar una trabajadora o un servicio borra sus filas (`ON DELETE CASCADE`).
- **Reservar**: `GET /api/trabajadores?servicioId=…` da solo las activas que hacen el servicio (sin `servicioId`, todas las activas). Una clienta no puede reservar con una trabajadora que no hace el servicio (409 «Esta trabajadora no hace este servicio.»; si el servicio no existe, sigue siendo 404). **El salón sí puede** dar esa cita desde la agenda. Las citas ya reservadas se quedan aunque la trabajadora deje de hacer el servicio. Las horas libres y los días no disponibles no miran si lo hace (solo la lista y la reserva).
- **Editar una trabajadora** (`PUT /api/admin/trabajadores/{id}`) sustituye todos sus datos, también `servicios` (ids; puede estar vacía) y `color` (obligatorios: 400 «Elige un color.», «Indica los servicios que hace.»). Un servicio que no existe → 404 y no cambia nada. Bloquea primero a la trabajadora (como una reserva: una reserva a la vez ve sus servicios de antes o los de después) y después los servicios de la lista, en orden de id (`findAllByIdBloqueando`): un servicio que se borra a la vez espera o ya no está (404), nunca un 500 ni un interbloqueo.
- **Color** (`ColorDeTrabajadora`, columna `enum`): uno de la paleta del salón (ROSA, CORAL, MOSTAZA, OLIVA, SALVIA, AGUA, LAVANDA, CIRUELA; los tokens `--trabajadora-*` del frontend). Uno que no es de la paleta → 400 «La petición no tiene un formato válido.». Se pueden repetir. `TrabajadorAdminDto` (lista del panel y agenda) lleva `color` y `servicios` (ids, de menor a mayor).
- En los tests, `DatosDePrueba` aplica la misma regla («lo nuevo, para todas»): cada servicio nuevo lo hacen todas las trabajadoras y cada trabajadora nueva, todos los servicios. `datos.noHace(trabajadora, servicio)` quita uno.

## Horario habitual y días cambiados a mano (`HorarioService`, Fase 9)

Fijadas por `HorarioHabitualApiTest` (reloj congelado):

- **Horario habitual** (`GET`/`PUT /api/admin/trabajadores/{id}/horario`, `{tramos: [{dia, horaInicio, horaFin}]}`, `dia` = `MONDAY`…`SUNDAY`; tabla `horario_habitual`, migración `V5`). Guardarlo lo sustituye y rehace los turnos desde hoy hasta **8 semanas** por delante (`HorarioService.SEMANAS`; hoy incluido), salvo los días cambiados a mano. Cada tramo acaba después de empezar y no pisa otro del mismo día (400; seguidos, sí). Se lee ordenado por día y hora.
- **Más allá de las 8 semanas**: un día lejano puede tener turnos (al volver al habitual desde la semana que se mira); guardar el horario rehace también esos días (salvo los cambiados a mano), así que al entrar en la ventana ya siguen el horario nuevo (Fase 9, del `/code-review` del cierre).
- **Días cambiados a mano** (`PUT /dias/{fecha}` con `{tramos: [{horaInicio, horaFin}]}`; vacía = ese día no trabaja; tabla `dias_cambiados`): el horario habitual ya no los toca. `DELETE /dias/{fecha}` vuelve al horario habitual. `GET /dias?desde=…&hasta=…` (las dos incluidas, `hasta` no antes de `desde`, como mucho 62 días) da cada día con sus tramos y `cambiado`. Año del 1 al 9998 en los tres (400). **Los días pasados no se cambian** ni vuelven al habitual (409 «Los días pasados no se cambian.»): sus turnos cuentan en la ocupación de los informes.
- **Citas protegidas**: ningún cambio (horario, día a mano o volver al habitual) se guarda si deja fuera una cita que ocupa su hueco y aún no ha empezado; 409 con la lista («Hay citas que quedarían fuera del horario: el 22/01 a las 18:00 y el 29/01 a las 17:00. Muévelas o cancélalas antes.») y no cambia nada.
- **La ventana se mantiene sola**: `HorarioService.completarTurnos()` da a cada día de la ventana sin turnos y sin cambiar a mano los tramos de su horario (solo añade; se puede repetir). Lo llama `config/TareasProgramadas` al arrancar y cada noche a las 00:05 (hora del salón). Quien no tiene horario, o no puede recibir citas (inactiva), no recibe nada: sus turnos antiguos se quedan.
- Todo cambio bloquea primero a la trabajadora (como una reserva; `completarTurnos`, a todas en orden de id): una reserva a la vez nunca deja una cita fuera (fijado en el mismo test, con 10 rondas).
- **Los turnos solo cambian así** (horario habitual, días a mano y `completarTurnos`). Los endpoints antiguos de turnos sueltos y de la semana en lote (`/api/admin/turnos`, `/turnos/batch`, `/trabajadores/{id}/turnos`) se quitaron en la Fase 9: no marcaban el día como cambiado a mano y el horario los habría pisado. Fijado en el mismo test (404).

## Informes (`InformeService`, Fase 9)

Fijados por `InformesApiTest` (reloj congelado; cada test usa su propio mes de 2028, porque los informes suman todo el salón):

- `GET /api/admin/informes?desde=…&hasta=…&agrupar=DIA|MES` (las dos fechas incluidas; como mucho 366 días; año del 1 al 9998; `hasta` no antes de `desde`: 400 con su mensaje).
- **Lo cobrado** (`cobrado`, `cobros`, `ingresos`) cuenta **el día del cobro**, como la caja: un cobro adelantado cuenta el día que se cobró. `ingresos` trae cada día (o cada mes, con su día 1) del periodo, también los que no tienen cobros. Se suma con `BigDecimal`.
- **Las citas** van por el día en que empiezan: `citas.total` (todas, también las canceladas), `canceladas` y `noVino`. **Servicios más pedidos**: sus citas sin cancelar («No vino» cuenta: se pidió), de más a menos y, con las mismas, por nombre.
- **Por trabajadora** (las que tienen turnos, citas que ocupan su hueco o cobros en el periodo, por id): `citas` y `minutosConCita` son las que ocupan su hueco (ni canceladas ni «No vino»); `minutosDeTurno`, sus turnos sin sus ausencias ni los cierres del salón (lo que se pisa no se resta dos veces); `ocupacion` = una entre otra (nula sin turnos); `cobrado`, lo cobrado de sus citas en el periodo. La `ocupacion` del equipo suma los minutos de todas.
- **Clientas** que vinieron (cita completada y ya empezada en el periodo): **nuevas** si su primera visita cae en el periodo, **habituales** si ya habían venido antes.

## Avisos del resumen del panel (`AvisosService`, Fase 9)

Fijados por `AvisosApiTest` (reloj congelado). `GET /api/admin/avisos` (la portada del panel; el resumen semanal antiguo, `/api/admin/stats/citas-semanales`, se quitó en la Fase 9):

- **Sin cerrar** (`sinCerrar`): las citas de los 30 días anteriores a hoy (`AvisosService.DIAS_ATRAS`; desde las 00:00 de hace 30 días hasta las 00:00 de hoy) que ya pasaron y siguen pendientes o confirmadas, sin cobro (ni cobradas, ni canceladas, ni «No vino»; una completada sin cobro, de antes de la Fase 8, tampoco), de la más antigua a la más nueva. Es la misma consulta que «por cobrar» de la caja (`findPorCobrar`). Las de hoy no: están en la caja del día.
- **Sin horario** (`sinHorario`): las trabajadoras que pueden recibir citas (activas) y no tienen horario habitual, por id: no reciben turnos nuevos.

## Reglas de ausencias y bloqueos (`PeriodoNoDisponibleService`)

Fijadas en la Fase 3 por `BloqueosAdminApiTest`:

- **Citas protegidas**: crear una ausencia no puede pisar las citas sin cancelar y todavía por empezar de su trabajadora, ni un bloqueo global las de ninguna (409 con mensaje). Las citas pasadas no cuentan.
- **Ausencias y bloqueos**: acaban después de empezar (400); las ausencias de una trabajadora que no existe → 404.
- **Lo que tiene citas no se borra** (una clienta o un servicio): 409 con mensaje, también si la cita se crea justo mientras se borra; y una cita cuya clienta o servicio se acaba de borrar responde 409, no 500. Fijado en `BorradosConCitasTest`.
- Un cuerpo ilegible (JSON mal formado, fecha mal escrita, tipo desconocido) → 400 "La petición no tiene un formato válido." (`ManejadorDeErrores`).

En los tests HTTP la base de datos es compartida entre clases: un bloqueo global choca con las citas que otros tests dejan, así que los tests que crean bloqueos globales válidos usan días propios (2031).

La regla "el hueco cabe" (pasado → trabajadora inactiva → fuera de turno → bloqueado → se solapa con una cita, gana el primero) está en un solo sitio, `AgendaDelDia` (sin base de datos): la usan tanto los huecos que se ofrecen como las reservas y cambios que se aceptan, así que no pueden separarse. `CitaService` carga la agenda y traduce cada rechazo a su mensaje.

Los días no disponibles cargan todo el rango de una vez (turnos, citas, ausencias y bloqueos globales: 4 consultas) y comprueban cada día con su `AgendaDelDia`; fijados en `CitaServiceTest`.

## Esquema de la base de datos — Flyway

- El esquema está en `src/main/resources/db/migration` y Flyway lo aplica al arrancar (también en cada test con Testcontainers). Hibernate no crea ni cambia tablas: `ddl-auto=validate` comprueba que el esquema coincide con las entidades y, si no, la aplicación no arranca.
- **Cambiar el esquema** (una columna, una tabla, un `enum` con un valor nuevo): migración nueva `V<n>__descripcion.sql`, con los tipos que Hibernate espera en MySQL 8 (`enum(...)` para `@Enumerated(STRING)`, `bit` para `boolean`, `datetime(6)`/`time(6)`, `float(53)` para `double`). **Nunca se edita una migración ya aplicada**: Flyway guarda su checksum y dejaría de arrancar.
- **Datos de ejemplo** (desarrollo local): `src/main/resources/db/datos-ejemplo/R__datos_de_ejemplo.sql`, aparte del esquema. Solo se cargan con `app.datos-de-ejemplo=true` (`DATOS_DE_EJEMPLO=true` en el `.env`; `DatosDeEjemploConfig` añade esa carpeta a Flyway). Por defecto no, y el perfil de tests lo fija a `false`. Es repetible (`R__`): Flyway la aplica después de las migraciones del esquema y otra vez si el archivo cambia, así que es idempotente (ids fijos y `ON DUPLICATE KEY UPDATE id = id`). Si una migración cambia el esquema, este archivo se actualiza en el mismo commit. Desactivarlos en una base de datos que ya los tiene no impide arrancar (`spring.flyway.ignore-migration-patterns=*:future,repeatable:missing`). Sin datos personales ni contraseñas reales (todas las cuentas: `sindinails`). Fijado en `DatosDeEjemploTest` y `DatosDeEjemploDesactivadosTest`.

## Testing — JUnit 5 + Spring Boot Test + Testcontainers (MySQL 8)

- Todo test de Spring lleva `@ActiveProfiles("test")` + `@Import(TestcontainersConfiguration.class)`. Así usa un MySQL 8 desechable (`@ServiceConnection`) y los valores fijos de `src/test/resources/application-test.properties` (incluido un secreto JWT solo para tests). No depende del `.env`.
- Los tests corren con la JVM en la hora de Madrid (`-Duser.timezone=Europe/Madrid` en `maven-surefire-plugin` y en los `jvmArgs` de PIT), como el backend en local: no dependen del equipo.
- Los tests de integración nunca usan el MySQL de desarrollo ni ninguna base de datos remota. La base de datos del contenedor empieza con el esquema de las migraciones y sin datos: cada test crea los suyos.
- `testcontainers.version` está fijada a 1.21.4 en el `pom.xml`, porque la 1.21.3 que trae Spring Boot no funciona con Docker Engine 29. No la quites al actualizar Spring Boot salvo que este ya traiga una versión igual o superior.
- Prioridad de caracterización: `CitaService` (disponibilidad de horarios, días no disponibles, solapes con turnos y ausencias, cancelación), autenticación/JWT y permisos por rol (`/api/admin/**` solo para ADMIN).
- Para endpoints: `@SpringBootTest` + MockMvc, comprobando estado HTTP, cuerpo JSON y seguridad (401/403).
