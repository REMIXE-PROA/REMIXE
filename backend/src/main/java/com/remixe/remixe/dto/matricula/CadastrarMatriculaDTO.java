package com.remixe.remixe.dto.matricula;

import jakarta.validation.constraints.NotNull;

public record CadastrarMatriculaDTO(
        @NotNull(message = "O ID do aluno é obrigatório.")
        Long alunoId,

        @NotNull(message = "O ID do curso é obrigatório.")
        Long cursoId
) {
}
