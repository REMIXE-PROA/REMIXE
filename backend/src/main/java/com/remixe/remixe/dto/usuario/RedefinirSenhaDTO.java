package com.remixe.remixe.dto.usuario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RedefinirSenhaDTO(
        @NotBlank(message = "Informe o e-mail corporativo.")
        @Email(message = "Informe um e-mail válido.")
        String email,

        @NotBlank(message = "Informe o código de verificação.")
        String codigo,

        @NotBlank(message = "Informe a nova senha.")
        @Size(min = 8, message = "A nova senha deve ter no mínimo 8 caracteres.")
        String novaSenha
) {
}
