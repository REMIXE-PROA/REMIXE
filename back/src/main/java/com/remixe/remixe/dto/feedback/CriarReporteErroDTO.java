package com.remixe.remixe.dto.feedback;

import com.remixe.remixe.model.enums.CategoriaReporteErro;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CriarReporteErroDTO(
        @NotNull(message = "O curso é obrigatório.")
        Long cursoId,

        @NotNull(message = "A aula é obrigatória.")
        Long recursoId,

        @NotNull(message = "O usuário é obrigatório.")
        Long alunoId,

        @NotNull(message = "A categoria do erro é obrigatória.")
        CategoriaReporteErro categoria,

        String abaOrigem,

        String enunciadoQuestao,

        @NotBlank(message = "Descreva o problema encontrado para ajudar o gestor.")
        String descricao
) {
}
