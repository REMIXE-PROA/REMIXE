package com.remixe.remixe.dto.feedback;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record SalvarAvaliacaoAulaDTO(
        @NotNull(message = "O curso é obrigatório.")
        Long cursoId,

        @NotNull(message = "A aula é obrigatória.")
        Long recursoId,

        @NotNull(message = "O usuário é obrigatório.")
        Long alunoId,

        @NotNull(message = "A nota de 1 a 5 é obrigatória.")
        @Min(value = 1, message = "A nota mínima é 1 estrela.")
        @Max(value = 5, message = "A nota máxima é 5 estrelas.")
        Integer nota,

        String comentario
) {
}
