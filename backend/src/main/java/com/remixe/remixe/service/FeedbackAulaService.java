package com.remixe.remixe.service;

import com.remixe.remixe.dto.feedback.*;
import com.remixe.remixe.model.*;
import com.remixe.remixe.model.enums.NivelAcesso;
import com.remixe.remixe.model.enums.StatusReporteErro;
import com.remixe.remixe.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class FeedbackAulaService {

    @Autowired
    private AvaliacaoAulaRepository avaliacaoRepository;

    @Autowired
    private ReporteErroAulaRepository reporteRepository;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private RecursoEducacionalRepository recursoRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Transactional
    public AvaliacaoAulaDTO salvarAvaliacao(SalvarAvaliacaoAulaDTO dto) {
        Usuario aluno = buscarUsuario(dto.alunoId());
        Curso curso = buscarCurso(dto.cursoId());
        RecursoEducacional recurso = buscarRecursoPertencenteAoCurso(dto.recursoId(), curso.getId());
        validarMesmaEmpresaOuSuperAdmin(aluno, curso);

        AvaliacaoAula avaliacao = avaliacaoRepository
                .findByRecursoIdAndAlunoId(recurso.getId(), aluno.getId())
                .orElseGet(AvaliacaoAula::new);

        avaliacao.setEmpresa(curso.getEmpresa());
        avaliacao.setCurso(curso);
        avaliacao.setRecurso(recurso);
        avaliacao.setAluno(aluno);
        avaliacao.setNota(dto.nota());
        avaliacao.setComentario(limparTextoOpcional(dto.comentario()));

        return toAvaliacaoDTO(avaliacaoRepository.save(avaliacao));
    }

    @Transactional
    public ReporteErroDTO criarReporte(CriarReporteErroDTO dto) {
        Usuario aluno = buscarUsuario(dto.alunoId());
        Curso curso = buscarCurso(dto.cursoId());
        RecursoEducacional recurso = buscarRecursoPertencenteAoCurso(dto.recursoId(), curso.getId());
        validarMesmaEmpresaOuSuperAdmin(aluno, curso);

        ReporteErroAula reporte = new ReporteErroAula();
        reporte.setEmpresa(curso.getEmpresa());
        reporte.setCurso(curso);
        reporte.setRecurso(recurso);
        reporte.setAluno(aluno);
        reporte.setCategoria(dto.categoria());

        String aba = limparTextoOpcional(dto.abaOrigem());
        if (aba != null && aba.length() > 40) {
            aba = aba.substring(0, 40);
        }
        reporte.setAbaOrigem(aba);
        reporte.setEnunciadoQuestao(limparTextoOpcional(dto.enunciadoQuestao()));
        reporte.setDescricao(dto.descricao().trim());
        reporte.setStatus(StatusReporteErro.ABERTO);

        return toReporteDTO(reporteRepository.save(reporte));
    }

    @Transactional(readOnly = true)
    public FeedbackCursoAlunoDTO listarFeedbackAlunoNoCurso(Long cursoId, Long alunoId) {
        Usuario aluno = buscarUsuario(alunoId);
        Curso curso = buscarCurso(cursoId);
        validarMesmaEmpresaOuSuperAdmin(aluno, curso);

        List<AvaliacaoAulaDTO> avaliacoes = avaliacaoRepository
                .listarPorCursoEAluno(cursoId, alunoId)
                .stream()
                .map(this::toAvaliacaoDTO)
                .toList();

        List<ReporteErroDTO> reportes = reporteRepository
                .listarPorCursoEAluno(cursoId, alunoId)
                .stream()
                .map(this::toReporteDTO)
                .toList();

        return new FeedbackCursoAlunoDTO(avaliacoes, reportes);
    }

    @Transactional(readOnly = true)
    public PainelFeedbacksGestorDTO listarPainelGestor(Long usuarioId, Long empresaIdFiltro) {
        Usuario gestor = buscarUsuario(usuarioId);
        validarPerfilGestor(gestor);

        Long empresaEscopo = gestor.getNivelAcesso() == NivelAcesso.SUPER_ADMIN
                ? (empresaIdFiltro != null ? empresaIdFiltro : (gestor.getEmpresa() != null ? gestor.getEmpresa().getId() : null))
                : (gestor.getEmpresa() != null ? gestor.getEmpresa().getId() : empresaIdFiltro);

        List<AvaliacaoAula> avaliacoesEntidades = empresaEscopo != null
                ? avaliacaoRepository.listarPorEmpresaComDetalhes(empresaEscopo)
                : avaliacaoRepository.listarTodasComDetalhes();

        List<ReporteErroAula> reportesEntidades = empresaEscopo != null
                ? reporteRepository.listarPorEmpresaComDetalhes(empresaEscopo)
                : reporteRepository.listarTodosComDetalhes();

        List<AvaliacaoAulaDTO> avaliacoes = avaliacoesEntidades.stream()
                .map(this::toAvaliacaoDTO)
                .toList();

        List<ReporteErroDTO> reportes = reportesEntidades.stream()
                .sorted(Comparator
                        .comparingInt((ReporteErroAula r) -> prioridadeStatus(r.getStatus()))
                        .thenComparing(ReporteErroAula::getCriadoEm, Comparator.reverseOrder()))
                .map(this::toReporteDTO)
                .toList();

        PainelFeedbacksGestorDTO.ResumoGeral resumo = calcularResumoGeral(avaliacoesEntidades, reportesEntidades);
        List<PainelFeedbacksGestorDTO.ResumoCursoFeedback> resumoPorCurso =
                agregarPorCurso(avaliacoesEntidades, reportesEntidades);

        return new PainelFeedbacksGestorDTO(resumo, resumoPorCurso, avaliacoes, reportes);
    }

    @Transactional
    public ReporteErroDTO atualizarStatusReporte(Long reporteId, AtualizarStatusReporteDTO dto) {
        Usuario gestor = buscarUsuario(dto.usuarioGestorId());
        validarPerfilGestor(gestor);

        ReporteErroAula reporte = reporteRepository.findById(reporteId)
                .orElseThrow(() -> new IllegalArgumentException("Reporte de erro não encontrado com ID: " + reporteId));

        if (gestor.getNivelAcesso() != NivelAcesso.SUPER_ADMIN
                && !gestor.getEmpresa().getId().equals(reporte.getEmpresa().getId())) {
            throw new IllegalStateException("Você não tem permissão para gerenciar reportes de outra empresa.");
        }

        reporte.setStatus(dto.status());
        String obs = limparTextoOpcional(dto.observacaoGestor());
        if (obs != null) {
            reporte.setObservacaoGestor(obs);
        }

        if (dto.status() == StatusReporteErro.RESOLVIDO || dto.status() == StatusReporteErro.DESCARTADO) {
            reporte.setResolvidoPor(gestor);
            reporte.setResolvidoEm(LocalDateTime.now());
        } else {
            reporte.setResolvidoPor(null);
            reporte.setResolvidoEm(null);
        }

        ReporteErroAula salvo = reporteRepository.save(reporte);
        return toReporteDTO(salvo);
    }

    private PainelFeedbacksGestorDTO.ResumoGeral calcularResumoGeral(
            List<AvaliacaoAula> avaliacoes,
            List<ReporteErroAula> reportes
    ) {
        Map<Integer, Long> distribuicao = new LinkedHashMap<>();
        for (int n = 5; n >= 1; n--) {
            distribuicao.put(n, 0L);
        }

        long somaNotas = 0;
        for (AvaliacaoAula av : avaliacoes) {
            int nota = av.getNota() != null ? av.getNota() : 0;
            somaNotas += nota;
            if (distribuicao.containsKey(nota)) {
                distribuicao.put(nota, distribuicao.get(nota) + 1);
            }
        }

        double media = avaliacoes.isEmpty()
                ? 0.0
                : Math.round((somaNotas * 10.0) / avaliacoes.size()) / 10.0;

        long abertos = 0;
        long emAnalise = 0;
        long resolvidos = 0;
        long descartados = 0;

        for (ReporteErroAula rep : reportes) {
            if (rep.getStatus() == StatusReporteErro.ABERTO) abertos++;
            else if (rep.getStatus() == StatusReporteErro.EM_ANALISE) emAnalise++;
            else if (rep.getStatus() == StatusReporteErro.RESOLVIDO) resolvidos++;
            else if (rep.getStatus() == StatusReporteErro.DESCARTADO) descartados++;
        }

        return new PainelFeedbacksGestorDTO.ResumoGeral(
                media,
                avaliacoes.size(),
                distribuicao,
                reportes.size(),
                abertos,
                emAnalise,
                resolvidos,
                descartados
        );
    }

    private List<PainelFeedbacksGestorDTO.ResumoCursoFeedback> agregarPorCurso(
            List<AvaliacaoAula> avaliacoes,
            List<ReporteErroAula> reportes
    ) {
        record Acumulador(String titulo, long somaNotas, long qtdNotas, long abertos, long totalReportes) {
        }

        Map<Long, Acumulador> mapa = new LinkedHashMap<>();

        for (AvaliacaoAula av : avaliacoes) {
            Long cid = av.getCurso().getId();
            Acumulador atual = mapa.getOrDefault(cid, new Acumulador(av.getCurso().getTitulo(), 0, 0, 0, 0));
            mapa.put(cid, new Acumulador(
                    atual.titulo(),
                    atual.somaNotas() + (av.getNota() != null ? av.getNota() : 0),
                    atual.qtdNotas() + 1,
                    atual.abertos(),
                    atual.totalReportes()
            ));
        }

        for (ReporteErroAula rep : reportes) {
            Long cid = rep.getCurso().getId();
            Acumulador atual = mapa.getOrDefault(cid, new Acumulador(rep.getCurso().getTitulo(), 0, 0, 0, 0));
            long abertoInc = (rep.getStatus() == StatusReporteErro.ABERTO || rep.getStatus() == StatusReporteErro.EM_ANALISE) ? 1 : 0;
            mapa.put(cid, new Acumulador(
                    atual.titulo(),
                    atual.somaNotas(),
                    atual.qtdNotas(),
                    atual.abertos() + abertoInc,
                    atual.totalReportes() + 1
            ));
        }

        List<PainelFeedbacksGestorDTO.ResumoCursoFeedback> lista = new ArrayList<>();
        for (Map.Entry<Long, Acumulador> e : mapa.entrySet()) {
            Acumulador ac = e.getValue();
            double media = ac.qtdNotas() == 0
                    ? 0.0
                    : Math.round((ac.somaNotas() * 10.0) / ac.qtdNotas()) / 10.0;
            lista.add(new PainelFeedbacksGestorDTO.ResumoCursoFeedback(
                    e.getKey(),
                    ac.titulo(),
                    media,
                    ac.qtdNotas(),
                    ac.abertos(),
                    ac.totalReportes()
            ));
        }

        lista.sort(Comparator
                .comparingLong(PainelFeedbacksGestorDTO.ResumoCursoFeedback::reportesAbertos).reversed()
                .thenComparingLong(PainelFeedbacksGestorDTO.ResumoCursoFeedback::totalAvaliacoes).reversed());

        return lista;
    }

    private int prioridadeStatus(StatusReporteErro status) {
        if (status == StatusReporteErro.ABERTO) return 0;
        if (status == StatusReporteErro.EM_ANALISE) return 1;
        if (status == StatusReporteErro.RESOLVIDO) return 2;
        return 3;
    }

    private Usuario buscarUsuario(Long id) {
        return usuarioRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado com ID: " + id));
    }

    private Curso buscarCurso(Long id) {
        return cursoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + id));
    }

    private RecursoEducacional buscarRecursoPertencenteAoCurso(Long recursoId, Long cursoId) {
        RecursoEducacional recurso = recursoRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Aula não encontrada com ID: " + recursoId));
        if (recurso.getCurso() == null || !recurso.getCurso().getId().equals(cursoId)) {
            throw new IllegalArgumentException("A aula informada não pertence a este curso.");
        }
        return recurso;
    }

    private void validarMesmaEmpresaOuSuperAdmin(Usuario usuario, Curso curso) {
        if (usuario.getNivelAcesso() == NivelAcesso.SUPER_ADMIN) {
            return;
        }
        if (usuario.getEmpresa() == null || curso.getEmpresa() == null
                || !usuario.getEmpresa().getId().equals(curso.getEmpresa().getId())) {
            throw new IllegalStateException("Você não possui acesso aos materiais desta organização.");
        }
    }

    private void validarPerfilGestor(Usuario usuario) {
        NivelAcesso nivel = usuario.getNivelAcesso();
        if (nivel != NivelAcesso.GESTOR && nivel != NivelAcesso.ADMIN && nivel != NivelAcesso.SUPER_ADMIN) {
            throw new IllegalStateException("Apenas gestores ou administradores podem gerenciar avaliações e reportes.");
        }
    }

    private String limparTextoOpcional(String texto) {
        if (texto == null) return null;
        String limpo = texto.trim();
        return limpo.isEmpty() ? null : limpo;
    }

    private AvaliacaoAulaDTO toAvaliacaoDTO(AvaliacaoAula av) {
        return new AvaliacaoAulaDTO(
                av.getId(),
                av.getEmpresa() != null ? av.getEmpresa().getId() : null,
                av.getCurso().getId(),
                av.getCurso().getTitulo(),
                av.getRecurso().getId(),
                av.getRecurso().getTitulo(),
                av.getRecurso().getOrdem(),
                av.getAluno().getId(),
                av.getAluno().getNome(),
                av.getAluno().getDepartamento() != null ? av.getAluno().getDepartamento().name() : null,
                av.getNota(),
                av.getComentario(),
                av.getCriadoEm(),
                av.getAtualizadoEm()
        );
    }

    private ReporteErroDTO toReporteDTO(ReporteErroAula rep) {
        return new ReporteErroDTO(
                rep.getId(),
                rep.getEmpresa() != null ? rep.getEmpresa().getId() : null,
                rep.getCurso().getId(),
                rep.getCurso().getTitulo(),
                rep.getRecurso().getId(),
                rep.getRecurso().getTitulo(),
                rep.getRecurso().getOrdem(),
                rep.getAluno().getId(),
                rep.getAluno().getNome(),
                rep.getAluno().getEmail(),
                rep.getAluno().getDepartamento() != null ? rep.getAluno().getDepartamento().name() : null,
                rep.getCategoria(),
                rep.getAbaOrigem(),
                rep.getEnunciadoQuestao(),
                rep.getDescricao(),
                rep.getStatus(),
                rep.getObservacaoGestor(),
                rep.getResolvidoPor() != null ? rep.getResolvidoPor().getNome() : null,
                rep.getCriadoEm(),
                rep.getResolvidoEm()
        );
    }
}
