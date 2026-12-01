package com.remixe.remixe.dto.matricula;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotNull;

public record ResponderQuizDTO(
        @NotNull(message = "O índice da alternativa escolhida é obrigatório.")
        @JsonAlias("alternativaEscolhida")
        Integer indiceEscolhido
) {
}
