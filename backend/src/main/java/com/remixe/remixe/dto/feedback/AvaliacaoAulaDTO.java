package com.remixe.remixe.dto.feedback;

import java.time.LocalDateTime;

public record AvaliacaoAulaDTO(
        Long id,
        Long empresaId,
        Long cursoId,
        String cursoTitulo,
        Long recursoId,
        String recursoTitulo,
        Integer ordemAula,
        Long alunoId,
        String alunoNome,
        String alunoDepartamento,
        Integer nota,
        String comentario,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm
) {
}
