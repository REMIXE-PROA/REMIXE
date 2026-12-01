package com.remixe.remixe.dto.matricula;

import jakarta.validation.constraints.NotNull;

public record DesbloquearQuizDTO(
        @NotNull(message = "O ID do recurso é obrigatório.")
        Long recursoId
) {
}
