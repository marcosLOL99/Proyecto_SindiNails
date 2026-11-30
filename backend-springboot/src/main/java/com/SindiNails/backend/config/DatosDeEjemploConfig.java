package com.SindiNails.backend.config;

import org.flywaydb.core.api.Location;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Arrays;
import java.util.stream.Stream;

/**
 * Datos de ejemplo para desarrollo local (db/datos-ejemplo): solo con app.datos-de-ejemplo=true
 * (DATOS_DE_EJEMPLO=true en el .env). Por defecto no se cargan, así nunca llegan a producción
 * ni a los tests, que empiezan con la base de datos vacía.
 */
@Configuration
@ConditionalOnProperty(name = "app.datos-de-ejemplo", havingValue = "true")
public class DatosDeEjemploConfig {

    static final String UBICACION = "classpath:db/datos-ejemplo";

    @Bean
    FlywayConfigurationCustomizer datosDeEjemplo() {
        return configuracion -> configuracion.locations(Stream.concat(
                Arrays.stream(configuracion.getLocations()), Stream.of(new Location(UBICACION)))
                .toArray(Location[]::new));
    }
}
