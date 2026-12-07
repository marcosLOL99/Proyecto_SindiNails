package com.SindiNails.backend.model;

public enum EstadoCita {
    PENDIENTE,
    CONFIRMADA,
    CANCELADA,
    COMPLETADA,
    /** La clienta no vino (lo marca el salón cuando la cita ya ha empezado). */
    NO_PRESENTADA
}
