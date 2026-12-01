package com.remixe.remixe.dto.usuario;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AtualizarUsuarioDTO(
        @NotBlank
        @Size(min = 3, max = 150)
        String nome,
        @NotBlank
        String email,
        String telefone,
        String fotoPerfil
) {
}
