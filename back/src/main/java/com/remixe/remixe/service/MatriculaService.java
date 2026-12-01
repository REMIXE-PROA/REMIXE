package com.remixe.remixe.service;

import com.remixe.remixe.dto.matricula.CadastrarMatriculaDTO;
import com.remixe.remixe.dto.matricula.DesbloquearQuizDTO;
import com.remixe.remixe.dto.matricula.RegistrarTentativaQuizDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.Matricula;
import com.remixe.remixe.model.ProgressoAulaMatricula;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.StatusMatricula;
import com.remixe.remixe.model.enums.TipoRecurso;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.MatriculaRepository;
import com.remixe.remixe.repository.ProgressoAulaMatriculaRepository;
import com.remixe.remixe.repository.RecursoEducacionalRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class MatriculaService {

    @Autowired
    private MatriculaRepository matriculaRepository;

    @Autowired
    private ProgressoAulaMatriculaRepository progressoAulaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private RecursoEducacionalRepository recursoRepository;

    @Autowired
    private CertificadoService certificadoService;

    public List<Matricula> listarTodas() {
        return matriculaRepository.findAll();
    }

    public List<Matricula> listarPorEmpresa(Long empresaId) {
        if (empresaId == null) {
            return matriculaRepository.findAll();
        }
        return matriculaRepository.findAll().stream()
                .filter(m -> (m.getCurso() != null && m.getCurso().getEmpresa() != null && empresaId.equals(m.getCurso().getEmpresa().getId()))
                        || (m.getAluno() != null && m.getAluno().getEmpresa() != null && empresaId.equals(m.getAluno().getEmpresa().getId())))
                .toList();
    }

    public List<Matricula> listarPorAluno(Long alunoId) {
        return matriculaRepository.findByAlunoId(alunoId);
    }

    public Matricula buscarPorId(Long id) {
        return matriculaRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Matrícula não encontrada com ID: " + id));
    }

    @Transactional
    public Matricula matricular(CadastrarMatriculaDTO dto) {
        Usuario aluno = usuarioRepository.findById(dto.alunoId())
                .orElseThrow(() -> new IllegalArgumentException("Aluno não encontrado com ID: " + dto.alunoId()));

        Curso curso = cursoRepository.findById(dto.cursoId())
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + dto.cursoId()));

        if (!aluno.getEmpresa().getId().equals(curso.getEmpresa().getId())) {
            throw new IllegalArgumentException("O aluno só pode se matricular em cursos da própria empresa.");
        }

        if (!Boolean.TRUE.equals(curso.getAtivo())) {
            throw new IllegalArgumentException("Não é possível se matricular em um curso inativo.");
        }

        if (curso.verificarTurmaNaoIniciada()) {
            throw new IllegalArgumentException("As inscrições para esta turma abrem apenas em "
                    + curso.formatarDataLimite(curso.getDataInicioTurma()) + ".");
        }

        if (curso.verificarTurmaEncerrada()) {
            throw new IllegalArgumentException("O período desta turma encerrou em "
                    + curso.formatarDataLimite(curso.getDataFimTurma()) + ".");
        }

        if (!curso.isVisivelPara(aluno.getDepartamento())) {
            throw new IllegalArgumentException("Este curso não está disponível para o departamento do aluno.");
        }

        if (matriculaRepository.existsByAlunoIdAndCursoId(dto.alunoId(), dto.cursoId())) {
            throw new IllegalArgumentException("O aluno já está matriculado neste curso.");
        }

        Matricula matricula = new Matricula();
        matricula.setAluno(aluno);
        matricula.setCurso(curso);

        return matriculaRepository.save(matricula);
    }

    private void validarVigenciaAcesso(Matricula matricula) {
        if (matricula == null || matricula.isConcluida() || matricula.getCurso() == null) {
            return;
        }
        Curso curso = matricula.getCurso();
        if (curso.verificarTurmaNaoIniciada()) {
            throw new IllegalStateException("Esta turma inicia apenas em "
                    + curso.formatarDataLimite(curso.getDataInicioTurma()) + ".");
        }
        if (curso.verificarAcessoExpirado(matricula.getDataMatricula())) {
            throw new IllegalStateException("O prazo de validade desta turma/matrícula expirou em "
                    + curso.formatarDataLimite(curso.obterDataLimiteEfetiva(matricula.getDataMatricula())) + ".");
        }
    }

    @Transactional
    public Matricula registrarProgresso(Long matriculaId, Double percentual) {
        Matricula matricula = buscarPorId(matriculaId);
        validarVigenciaAcesso(matricula);

        Curso curso = matricula.getCurso();
        boolean exigeAvaliacoes = curso != null && "AVALIACOES".equalsIgnoreCase(curso.getCriterioConclusao());
        int notaMin = (curso != null && curso.getNotaMinimaAprovacao() != null) ? curso.getNotaMinimaAprovacao() : 70;
        double nota = matricula.getNotaAtual() != null ? matricula.getNotaAtual() : 0.0;

        double pctAjustado = percentual != null ? percentual : 0.0;
        if (exigeAvaliacoes && pctAjustado >= 100.0 && nota < notaMin) {
            pctAjustado = 99.0;
        }
        matricula.registrarProgresso(pctAjustado);
        return salvarEMintarCertificado(matricula);
    }

    @Transactional
    public Matricula concluirRecurso(Long matriculaId, Long recursoId) {
        Matricula matricula = buscarPorId(matriculaId);
        validarVigenciaAcesso(matricula);
        RecursoEducacional recurso = recursoRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Recurso não encontrado com ID: " + recursoId));

        if (!recurso.getCurso().getId().equals(matricula.getCurso().getId())) {
            throw new IllegalArgumentException("Este recurso não pertence ao curso desta matrícula.");
        }

        if (!matricula.getRecursosConcluidos().contains(recurso)) {
            matricula.getRecursosConcluidos().add(recurso);
        }

        ProgressoAulaMatricula progressoAula = obterOuCriarProgressoAula(matricula, recursoId);
        progressoAula.setConcluida(true);
        progressoAula.setBloqueadoRevisao(false);
        progressoAula.setErrosConsecutivos(0);
        progressoAulaRepository.save(progressoAula);

        recalcularProgressoPorCriterio(matricula);
        return salvarEMintarCertificado(matricula);
    }

    @Transactional
    public Matricula registrarTentativaQuiz(Long matriculaId, RegistrarTentativaQuizDTO dto) {
        Matricula matricula = buscarPorId(matriculaId);
        validarVigenciaAcesso(matricula);

        if (matricula.getStatus() == StatusMatricula.TRANCADA) {
            throw new IllegalStateException("Não é possível responder quiz em uma matrícula trancada.");
        }

        RecursoEducacional recurso = recursoRepository.findById(dto.recursoId())
                .orElseThrow(() -> new IllegalArgumentException("Recurso não encontrado com ID: " + dto.recursoId()));

        if (!recurso.getCurso().getId().equals(matricula.getCurso().getId())) {
            throw new IllegalArgumentException("Este recurso não pertence ao curso desta matrícula.");
        }

        ProgressoAulaMatricula progressoAula = obterOuCriarProgressoAula(matricula, dto.recursoId());
        if (Boolean.TRUE.equals(progressoAula.getBloqueadoRevisao())) {
            throw new IllegalStateException("Esta aula exige revisão de conteúdo antes de tentar novamente o quiz.");
        }

        int totalTentativasCurso = (matricula.getTotalTentativasQuiz() != null ? matricula.getTotalTentativasQuiz() : 0) + 1;
        int totalAcertosCurso = matricula.getTotalAcertosQuiz() != null ? matricula.getTotalAcertosQuiz() : 0;

        progressoAula.setTotalTentativas((progressoAula.getTotalTentativas() != null ? progressoAula.getTotalTentativas() : 0) + 1);

        if (Boolean.TRUE.equals(dto.acertou())) {
            totalAcertosCurso += 1;
            progressoAula.setTotalAcertos((progressoAula.getTotalAcertos() != null ? progressoAula.getTotalAcertos() : 0) + 1);
            progressoAula.setErrosConsecutivos(0);
            progressoAula.setBloqueadoRevisao(false);
            progressoAula.setConcluida(true);

            if (!matricula.getRecursosConcluidos().contains(recurso)) {
                matricula.getRecursosConcluidos().add(recurso);
            }
        } else {
            int erros = (progressoAula.getErrosConsecutivos() != null ? progressoAula.getErrosConsecutivos() : 0) + 1;
            progressoAula.setErrosConsecutivos(erros);

            int maxTentativasAntesTrava = (matricula.getCurso().getTentativasQuiz() != null && matricula.getCurso().getTentativasQuiz() > 0)
                    ? matricula.getCurso().getTentativasQuiz()
                    : 3;
            if (erros >= maxTentativasAntesTrava) {
                progressoAula.setBloqueadoRevisao(true);
            }
        }

        matricula.setTotalTentativasQuiz(totalTentativasCurso);
        matricula.setTotalAcertosQuiz(totalAcertosCurso);
        double notaPercentual = Math.round((totalAcertosCurso * 1000.0) / totalTentativasCurso) / 10.0;
        matricula.setNotaAtual(notaPercentual);

        progressoAulaRepository.save(progressoAula);
        recalcularProgressoPorCriterio(matricula);

        return salvarEMintarCertificado(matricula);
    }

    private Matricula salvarEMintarCertificado(Matricula matricula) {
        Matricula salva = matriculaRepository.save(matricula);
        if (salva.isConcluida()) {
            certificadoService.garantirCertificadoSeElegivel(salva);
        }
        return salva;
    }

    @Transactional
    public Matricula desbloquearRevisaoQuiz(Long matriculaId, DesbloquearQuizDTO dto) {
        Matricula matricula = buscarPorId(matriculaId);
        validarVigenciaAcesso(matricula);

        ProgressoAulaMatricula progressoAula = obterOuCriarProgressoAula(matricula, dto.recursoId());
        progressoAula.setBloqueadoRevisao(false);
        progressoAula.setErrosConsecutivos(0);
        progressoAulaRepository.save(progressoAula);

        return buscarPorId(matriculaId);
    }

    @Transactional
    public Matricula salvarTempoVideo(Long matriculaId, Long recursoId, Double tempoSegundos) {
        Matricula matricula = buscarPorId(matriculaId);
        if (matricula.getStatus() == StatusMatricula.TRANCADA) {
            return matricula;
        }
        Curso curso = matricula.getCurso();
        if (curso == null || Boolean.FALSE.equals(curso.getSalvarProgressoAutomaticamente())) {
            return matricula;
        }

        RecursoEducacional recurso = recursoRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Recurso não encontrado com ID: " + recursoId));

        if (!recurso.getCurso().getId().equals(curso.getId())) {
            throw new IllegalArgumentException("Este recurso não pertence ao curso desta matrícula.");
        }

        double valorLimpo = (tempoSegundos != null && Double.isFinite(tempoSegundos) && tempoSegundos > 0.0)
                ? Math.round(tempoSegundos * 10.0) / 10.0
                : 0.0;

        ProgressoAulaMatricula progressoAula = obterOuCriarProgressoAula(matricula, recursoId);
        progressoAula.setTempoVideoSegundos(valorLimpo);
        progressoAulaRepository.save(progressoAula);

        return matriculaRepository.save(matricula);
    }

    private ProgressoAulaMatricula obterOuCriarProgressoAula(Matricula matricula, Long recursoId) {
        return progressoAulaRepository
                .findByMatriculaIdAndRecursoId(matricula.getId(), recursoId)
                .orElseGet(() -> {
                    ProgressoAulaMatricula novo = new ProgressoAulaMatricula();
                    novo.setMatricula(matricula);
                    novo.setRecursoId(recursoId);
                    novo.setErrosConsecutivos(0);
                    novo.setBloqueadoRevisao(false);
                    novo.setTotalTentativas(0);
                    novo.setTotalAcertos(0);
                    novo.setConcluida(false);
                    novo.setTempoVideoSegundos(0.0);
                    ProgressoAulaMatricula salvo = progressoAulaRepository.save(novo);
                    matricula.getProgressoAulas().add(salvo);
                    return salvo;
                });
    }

    private void recalcularProgressoPorCriterio(Matricula matricula) {
        Curso curso = matricula.getCurso();
        if (curso == null) return;

        List<RecursoEducacional> visiveis = curso.getRecursos() != null ? curso.getRecursos() : List.of();

        int totalVisiveis = visiveis.size();
        if (totalVisiveis == 0) return;

        long concluidasVisiveis = visiveis.stream()
                .filter(r -> matricula.getRecursosConcluidos().stream()
                        .anyMatch(c -> c.getId().equals(r.getId())))
                .count();

        double pctAulas = Math.min(100.0, Math.round((concluidasVisiveis * 100.0) / totalVisiveis));
        boolean todasConcluidas = concluidasVisiveis >= totalVisiveis;
        boolean exigeAvaliacoes = "AVALIACOES".equalsIgnoreCase(curso.getCriterioConclusao());
        int notaMinima = curso.getNotaMinimaAprovacao() != null ? curso.getNotaMinimaAprovacao() : 70;
        double notaAtual = matricula.getNotaAtual() != null ? matricula.getNotaAtual() : 0.0;

        if (matricula.getStatus() == StatusMatricula.CONCLUIDA) {
            matricula.registrarProgresso(100.0);
            return;
        }

        if (todasConcluidas && (!exigeAvaliacoes || notaAtual >= notaMinima)) {
            matricula.registrarProgresso(100.0);
        } else {
            double pctNaoConcluido = todasConcluidas ? 99.0 : Math.min(99.0, pctAulas);
            matricula.registrarProgresso(pctNaoConcluido);
        }
    }

    @Transactional
    public boolean responderQuiz(Long matriculaId, Long recursoId, Integer indiceEscolhido) {
        Matricula matricula = buscarPorId(matriculaId);
        validarVigenciaAcesso(matricula);

        RecursoEducacional recurso = recursoRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Recurso não encontrado com ID: " + recursoId));

        if (recurso.getTipo() != TipoRecurso.QUIZ || recurso.getQuiz() == null) {
            throw new IllegalArgumentException("Este recurso não é um quiz.");
        }

        boolean acertou = recurso.getQuiz().verificarResposta(indiceEscolhido);
        if (acertou) {
            concluirRecurso(matriculaId, recursoId);
        }
        return acertou;
    }

    @Transactional
    public Matricula trancar(Long matriculaId) {
        Matricula matricula = buscarPorId(matriculaId);
        matricula.trancar();
        return matriculaRepository.save(matricula);
    }
}
