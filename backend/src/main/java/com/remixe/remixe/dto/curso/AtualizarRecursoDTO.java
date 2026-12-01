package com.remixe.remixe.dto.curso;

import com.remixe.remixe.model.DadosQuiz;
import com.remixe.remixe.model.enums.TipoRecurso;
import jakarta.validation.constraints.NotBlank;

public record AtualizarRecursoDTO(
        @NotBlank(message = "O título do recurso é obrigatório.")
        String titulo,

        String nomeModulo,

        TipoRecurso tipo,

        String urlArquivo,

        String conteudoTexto,

        DadosQuiz quiz,

        Integer ordem,

        String resumoAula,

        String topicosSlides,

        String transcricaoCompleta
) {
    public AtualizarRecursoDTO(
            String titulo,
            String nomeModulo,
            TipoRecurso tipo,
            String urlArquivo,
            String conteudoTexto,
            DadosQuiz quiz,
            Integer ordem
    ) {
        this(titulo, nomeModulo, tipo, urlArquivo, conteudoTexto, quiz, ordem, null, null, null);
    }
}
