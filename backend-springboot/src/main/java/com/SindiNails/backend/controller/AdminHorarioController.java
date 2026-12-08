package com.SindiNails.backend.controller;

import com.SindiNails.backend.dto.DiaDeTrabajoDto;
import com.SindiNails.backend.dto.HorarioDto;
import com.SindiNails.backend.dto.TramosDelDiaDto;
import com.SindiNails.backend.service.HorarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** El horario habitual de cada trabajadora y sus días (Fase 9). */
@RestController
@RequestMapping("/api/admin/trabajadores/{trabajadorId}")
@RequiredArgsConstructor
public class AdminHorarioController {

    private final HorarioService horarioService;

    @GetMapping("/horario")
    public HorarioDto getHorario(@PathVariable Long trabajadorId) {
        return horarioService.getHorario(trabajadorId);
    }

    @PutMapping("/horario")
    public HorarioDto guardarHorario(@PathVariable Long trabajadorId, @Valid @RequestBody HorarioDto horario) {
        return horarioService.guardarHorario(trabajadorId, horario);
    }

    @GetMapping("/dias")
    public List<DiaDeTrabajoDto> getDias(@PathVariable Long trabajadorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return horarioService.getDias(trabajadorId, desde, hasta);
    }

    @PutMapping("/dias/{fecha}")
    public DiaDeTrabajoDto cambiarDia(@PathVariable Long trabajadorId,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @Valid @RequestBody TramosDelDiaDto dia) {
        return horarioService.cambiarDia(trabajadorId, fecha, dia.tramos());
    }

    @DeleteMapping("/dias/{fecha}")
    public DiaDeTrabajoDto volverAlHorarioHabitual(@PathVariable Long trabajadorId,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return horarioService.volverAlHorarioHabitual(trabajadorId, fecha);
    }
}
