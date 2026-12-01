package com.remixe.remixe.dto.matricula;

import jakarta.validation.constraints.NotNull;

public record RegistrarTentativaQuizDTO(
        @NotNull(message = "O ID do recurso é obrigatório.")
        Long recursoId,

        @NotNull(message = "O resultado da tentativa é obrigatório.")
        Boolean acertou
) {
}
