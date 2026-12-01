package com.remixe.remixe.dto.usuario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ValidarCodigoRecuperacaoDTO(
        @NotBlank(message = "Informe o e-mail corporativo.")
        @Email(message = "Informe um e-mail válido.")
        String email,

        @NotBlank(message = "Informe o código de verificação de 6 dígitos.")
        String codigo
) {
}
