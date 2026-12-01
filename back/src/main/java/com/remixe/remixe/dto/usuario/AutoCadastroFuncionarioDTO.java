package com.remixe.remixe.dto.usuario;

import com.remixe.remixe.model.enums.Departamento;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AutoCadastroFuncionarioDTO(
        @NotBlank(message = "O nome é obrigatório.")
        @Size(min = 3, max = 150, message = "O nome deve ter entre 3 e 150 caracteres.")
        String nome,

        @NotBlank(message = "O e-mail corporativo é obrigatório.")
        @Email(message = "Informe um e-mail válido.")
        String email,

        String cpf,

        String telefone,

        String cargo,

        String matricula,

        @NotNull(message = "Selecione o departamento.")
        Departamento departamento,

        @NotNull(message = "Selecione a empresa.")
        Long empresaId,

        @NotBlank(message = "A senha é obrigatória.")
        @Size(min = 8, max = 100, message = "A senha deve ter pelo menos 8 caracteres.")
        String senha
) {
}
