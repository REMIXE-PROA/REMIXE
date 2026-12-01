package com.remixe.remixe.dto.usuario;

import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AtualizarUsuarioAdminDTO(
        @NotBlank(message = "O nome é obrigatório.")
        @Size(min = 3, max = 150, message = "O nome deve ter entre 3 e 150 caracteres.")
        String nome,

        String telefone, // Opcional (sem @NotBlank)

        @NotNull(message = "O departamento é obrigatório.")
        Departamento departamento,

        @NotNull(message = "O nível de acesso é obrigatório.")
        NivelAcesso nivelAcesso,

        @NotNull(message = "O status de ativo/inativo é obrigatório.")
        Boolean ativo
) {
}