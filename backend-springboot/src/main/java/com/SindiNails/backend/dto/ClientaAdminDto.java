package com.SindiNails.backend.dto;

import com.SindiNails.backend.model.Role;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Una clienta tal y como la ve y la edita el salón (/api/admin/clientes). A diferencia de
 * {@link UsuarioDto} (el perfil que ve la propia clienta), lleva las notas internas y dice si
 * tiene cuenta en la web. Solo el nombre y el teléfono son obligatorios: el salón puede dar de
 * alta a quien pide cita por teléfono sin email (pero a una clienta con cuenta no se le quita).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientaAdminDto {

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long id;

    @NotBlank(message = "El nombre es obligatorio.")
    private String nombre;

    private String apellidos;

    @Email(message = "El email no es válido.")
    private String email;

    @NotBlank(message = "El teléfono es obligatorio.")
    private String telefono;

    @Size(max = 2000, message = "Las notas no pueden pasar de 2000 caracteres.")
    private String notas;

    /** Si puede entrar en la web (tiene contraseña). */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private boolean tieneCuenta;

    /** El comienzo de su última visita (cita completada que ya ha empezado); nulo si nunca ha venido. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private LocalDateTime ultimaVisita;

    /** Siempre USER: se devuelve, pero nunca se cambia desde aquí. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Role role;

    /** Un email vacío (o solo con espacios) es una clienta sin email, no un email mal escrito. */
    public void setEmail(String email) {
        this.email = email == null || email.isBlank() ? null : email.trim();
    }
}
