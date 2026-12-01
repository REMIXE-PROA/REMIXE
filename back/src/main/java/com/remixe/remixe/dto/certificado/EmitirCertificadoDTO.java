package com.remixe.remixe.dto.certificado;

public record EmitirCertificadoDTO(
        Long matriculaId,
        Long alunoId,
        Long cursoId
) {
}
