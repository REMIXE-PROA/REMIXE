package com.remixe.remixe.dto.curso;

import com.remixe.remixe.model.DadosQuiz;
import com.remixe.remixe.model.enums.TipoRecurso;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CadastrarRecursoDTO(
        @NotBlank(message = "O título do recurso é obrigatório.")
        String titulo,

        String nomeModulo,

        @NotNull(message = "O tipo do recurso é obrigatório.")
        TipoRecurso tipo,

        String urlArquivo,

        String conteudoTexto,

        DadosQuiz quiz,

        Integer ordem
) {
}
