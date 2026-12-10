package com.SindiNails.backend.model;


import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "trabajadores")
public class Trabajador {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private String apellidos;

    @Builder.Default
    private boolean activo = true;

    /** Su color en la agenda. */
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private ColorDeTrabajadora color = ColorDeTrabajadora.ROSA;

    /** Los servicios que hace: la reserva de las clientas solo la ofrece para ellos. */
    @ManyToMany
    @JoinTable(name = "trabajador_servicio", joinColumns = @JoinColumn(name = "trabajador_id"),
            inverseJoinColumns = @JoinColumn(name = "servicio_id"))
    @Builder.Default
    private Set<ServicioLocal> servicios = new HashSet<>();

    /** Su horario de cada semana: genera sus turnos (HorarioService). */
    @ElementCollection
    @CollectionTable(name = "horario_habitual", joinColumns = @JoinColumn(name = "trabajador_id"))
    @Builder.Default
    private List<TramoHabitual> horario = new ArrayList<>();

    /** Los días cambiados a mano: el horario habitual no los toca. */
    @ElementCollection
    @CollectionTable(name = "dias_cambiados", joinColumns = @JoinColumn(name = "trabajador_id"))
    @Column(name = "fecha")
    @Builder.Default
    private Set<LocalDate> diasCambiados = new HashSet<>();

    @OneToMany(mappedBy = "trabajador", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<PeriodoNoDisponible> periodosNoDisponibles;

    @OneToMany(mappedBy = "trabajador", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<Turno> turnos = new ArrayList<>();
}
