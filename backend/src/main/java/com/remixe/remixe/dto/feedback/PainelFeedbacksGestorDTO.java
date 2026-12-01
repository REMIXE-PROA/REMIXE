package com.remixe.remixe.dto.feedback;

import java.util.List;
import java.util.Map;

public record PainelFeedbacksGestorDTO(
        ResumoGeral resumo,
        List<ResumoCursoFeedback> resumoPorCurso,
        List<AvaliacaoAulaDTO> avaliacoes,
        List<ReporteErroDTO> reportes
) {
    public record ResumoGeral(
            double mediaGeral,
            long totalAvaliacoes,
            Map<Integer, Long> distribuicaoNotas,
            long totalReportes,
            long reportesAbertos,
            long reportesEmAnalise,
            long reportesResolvidos,
            long reportesDescartados
    ) {
    }

    public record ResumoCursoFeedback(
            Long cursoId,
            String cursoTitulo,
            double mediaNota,
            long totalAvaliacoes,
            long reportesAbertos,
            long totalReportes
    ) {
    }
}
