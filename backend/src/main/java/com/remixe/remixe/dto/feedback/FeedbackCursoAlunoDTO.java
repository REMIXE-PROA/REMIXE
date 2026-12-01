package com.remixe.remixe.dto.feedback;

import java.util.List;

public record FeedbackCursoAlunoDTO(
        List<AvaliacaoAulaDTO> avaliacoes,
        List<ReporteErroDTO> meusReportes
) {
}
