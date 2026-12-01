package com.remixe.remixe.dto.curso;

import com.remixe.remixe.model.enums.Departamento;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.util.List;

public record AtualizarCursoDTO(
        @NotBlank(message = "O título é obrigatório.")
        String titulo,

        String subDescricao,

        String descricao,

        String imagemCapa,

        Integer cargaHoraria,

        List<Departamento> visibilidade,

        Boolean salvarProgressoAutomaticamente,

        Boolean permitirContinuarOndeParou,

        Boolean emitirCertificado,

        Integer notaMinimaAprovacao,

        Integer tentativasQuiz,

        String criterioConclusao,

        String nomeTurma,

        LocalDate dataInicioTurma,

        LocalDate dataFimTurma,

        Integer prazoDiasAcesso,

        Boolean atualizarPeriodoTurma,

        Boolean ativo
) {
}
