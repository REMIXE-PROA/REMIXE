package com.remixe.remixe.dto.curso;

import com.remixe.remixe.model.enums.Departamento;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record CadastrarCursoDTO(
        @NotBlank(message = "O título é obrigatório.")
        String titulo,

        String subDescricao,

        String descricao,

        String imagemCapa,

        Integer cargaHoraria,

        List<Departamento> visibilidade,

        Long empresaId,

        @NotNull(message = "O ID do autor é obrigatório.")
        Long autorId,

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

        Boolean ativo,

        @Valid
        List<CadastrarRecursoDTO> recursos
) {
}
