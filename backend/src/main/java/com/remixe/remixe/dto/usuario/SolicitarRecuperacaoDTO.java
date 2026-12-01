package com.remixe.remixe.dto.usuario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record SolicitarRecuperacaoDTO(
        @NotBlank(message = "Informe o e-mail corporativo.")
        @Email(message = "Informe um e-mail válido.")
        String email
) {
}
