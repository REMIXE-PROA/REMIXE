package com.remixe.remixe.dto.certificado;

import com.remixe.remixe.model.Certificado;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.Matricula;

import java.time.LocalDateTime;

public record CertificadoPublicoDTO(
        boolean valido,
        String statusValidacao,
        String motivoRevogacao,
        String codigoValidacao,
        String nomeAluno,
        String tituloCurso,
        String nomeAutor,
        String nomeEmpresa,
        Integer cargaHoraria,
        Integer totalAulas,
        Double notaFinal,
        Integer totalTentativasQuiz,
        Integer totalAcertosQuiz,
        Integer notaMinimaAprovacao,
        String criterioConclusao,
        LocalDateTime dataEmissao,
        Long matriculaId,
        Long cursoId
) {
    public static CertificadoPublicoDTO fromEntity(Certificado cert) {
        boolean revogado = Boolean.TRUE.equals(cert.getRevogado());
        Matricula mat = cert.getMatricula();
        Curso curso = mat != null ? mat.getCurso() : null;

        Double notaFinal = cert.getNotaFinalSnapshot();
        Integer tentativas = cert.getTotalTentativasQuizSnapshot();
        Integer acertos = cert.getTotalAcertosQuizSnapshot();
        if (tentativas == null && mat != null) {
            tentativas = mat.getTotalTentativasQuiz();
            acertos = mat.getTotalAcertosQuiz();
            if (notaFinal == null && tentativas != null && tentativas > 0) {
                notaFinal = mat.getNotaAtual();
            }
        }

        Integer notaMinima = cert.getNotaMinimaSnapshot();
        if (notaMinima == null && curso != null) {
            notaMinima = curso.getNotaMinimaAprovacao() != null ? curso.getNotaMinimaAprovacao() : 70;
        }

        String criterio = cert.getCriterioConclusaoSnapshot();
        if (criterio == null && curso != null) {
            criterio = "AVALIACOES".equalsIgnoreCase(curso.getCriterioConclusao())
                    ? "AVALIACOES"
                    : "TODAS_AULAS";
        }

        return new CertificadoPublicoDTO(
                !revogado,
                revogado ? "REVOGADO" : "VALIDO",
                cert.getMotivoRevogacao(),
                cert.getCodigoValidacao(),
                cert.getNomeAlunoSnapshot(),
                cert.getTituloCursoSnapshot(),
                cert.getNomeInstrutorSnapshot(),
                cert.getNomeEmpresaSnapshot(),
                cert.getCargaHorariaSnapshot(),
                cert.getTotalAulasSnapshot(),
                notaFinal,
                tentativas,
                acertos,
                notaMinima,
                criterio,
                cert.getDataEmissao(),
                mat != null ? mat.getId() : null,
                cert.getCursoIdSnapshot()
        );
    }

    public static CertificadoPublicoDTO naoEncontrado(String codigo) {
        return new CertificadoPublicoDTO(
                false,
                "NAO_ENCONTRADO",
                null,
                codigo,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
    }
}
