package com.remixe.remixe.dto.feedback;

import com.remixe.remixe.model.enums.CategoriaReporteErro;
import com.remixe.remixe.model.enums.StatusReporteErro;

import java.time.LocalDateTime;

public record ReporteErroDTO(
        Long id,
        Long empresaId,
        Long cursoId,
        String cursoTitulo,
        Long recursoId,
        String recursoTitulo,
        Integer ordemAula,
        Long alunoId,
        String alunoNome,
        String alunoEmail,
        String alunoDepartamento,
        CategoriaReporteErro categoria,
        String abaOrigem,
        String enunciadoQuestao,
        String descricao,
        StatusReporteErro status,
        String observacaoGestor,
        String resolvidoPorNome,
        LocalDateTime criadoEm,
        LocalDateTime resolvidoEm
) {
}
