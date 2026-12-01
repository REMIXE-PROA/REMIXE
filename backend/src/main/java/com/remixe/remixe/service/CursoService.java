package com.remixe.remixe.service;

import com.remixe.remixe.dto.curso.AtualizarCursoDTO;
import com.remixe.remixe.dto.curso.AtualizarRecursoDTO;
import com.remixe.remixe.dto.curso.CadastrarCursoDTO;
import com.remixe.remixe.dto.curso.CadastrarRecursoDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.Matricula;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.repository.AvaliacaoAulaRepository;
import com.remixe.remixe.repository.CertificadoRepository;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.EmpresaRepository;
import com.remixe.remixe.repository.MatriculaRepository;
import com.remixe.remixe.repository.RecursoEducacionalRepository;
import com.remixe.remixe.repository.ReporteErroAulaRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class CursoService {

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private EmpresaRepository empresaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RecursoEducacionalRepository recursoEducacionalRepository;

    @Autowired
    private AvaliacaoAulaRepository avaliacaoAulaRepository;

    @Autowired
    private ReporteErroAulaRepository reporteErroAulaRepository;

    @Autowired
    private MatriculaRepository matriculaRepository;

    @Autowired
    private CertificadoRepository certificadoRepository;

    public List<Curso> listarTodos() {
        return cursoRepository.findAll();
    }

    public List<Curso> listarPorEmpresa(Long empresaId) {
        return cursoRepository.findByEmpresaId(empresaId);
    }

    public Curso buscarPorId(Long id) {
        return cursoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + id));
    }

    @Transactional
    public Curso salvar(CadastrarCursoDTO dto) {
        Usuario autor = usuarioRepository.findById(dto.autorId())
                .orElseThrow(() -> new IllegalArgumentException("Autor não encontrado com ID: " + dto.autorId()));

        Empresa empresa;
        if (dto.empresaId() != null) {
            empresa = empresaRepository.findById(dto.empresaId())
                    .orElseThrow(() -> new IllegalArgumentException("Empresa não encontrada com ID: " + dto.empresaId()));
        } else {
            empresa = autor.getEmpresa();
        }

        Curso curso = new Curso();
        curso.setTitulo(dto.titulo());
        curso.setSubDescricao(dto.subDescricao());
        curso.setDescricao(dto.descricao());
        curso.setImagemCapa(dto.imagemCapa());
        curso.setCargaHoraria(dto.cargaHoraria() != null && dto.cargaHoraria() > 0 ? dto.cargaHoraria() : 1);
        if (dto.visibilidade() != null) {
            curso.setVisibilidade(dto.visibilidade());
        }
        curso.setEmpresa(empresa);
        curso.setAutor(autor);
        curso.setSalvarProgressoAutomaticamente(dto.salvarProgressoAutomaticamente());
        curso.setPermitirContinuarOndeParou(dto.permitirContinuarOndeParou());
        curso.setEmitirCertificado(dto.emitirCertificado());
        curso.setNotaMinimaAprovacao(dto.notaMinimaAprovacao());
        curso.setTentativasQuiz(dto.tentativasQuiz());
        curso.setCriterioConclusao(dto.criterioConclusao());
        curso.setNomeTurma(dto.nomeTurma());
        curso.setDataInicioTurma(dto.dataInicioTurma());
        curso.setDataFimTurma(dto.dataFimTurma());
        if (dto.prazoDiasAcesso() != null) {
            curso.setPrazoDiasAcesso(Math.max(0, dto.prazoDiasAcesso()));
        }
        curso.setAtivo(dto.ativo());

        if (dto.recursos() != null && !dto.recursos().isEmpty()) {
            List<RecursoEducacional> recursos = new ArrayList<>();
            for (CadastrarRecursoDTO recursoDTO : dto.recursos()) {
                RecursoEducacional recurso = new RecursoEducacional();
                recurso.setTitulo(recursoDTO.titulo());
                recurso.setNomeModulo(recursoDTO.nomeModulo());
                recurso.setTipo(recursoDTO.tipo());
                recurso.setUrlArquivo(recursoDTO.urlArquivo());
                recurso.setConteudoTexto(recursoDTO.conteudoTexto());
                recurso.setQuiz(recursoDTO.quiz());
                recurso.setOrdem(recursoDTO.ordem());
                recurso.setCurso(curso);
                recurso.validarConteudo();
                recursos.add(recurso);
            }
            curso.setRecursos(recursos);
        }

        return cursoRepository.save(curso);
    }

    @Transactional
    public Curso atualizar(Long id, AtualizarCursoDTO dto) {
        Curso curso = buscarPorId(id);
        curso.atualizarConteudo(dto);
        return cursoRepository.save(curso);
    }

    @Transactional
    public void excluir(Long id) {
        Curso curso = buscarPorId(id);
        avaliacaoAulaRepository.deleteByCursoId(id);
        reporteErroAulaRepository.deleteByCursoId(id);
        // Remove certificados e matrículas vinculadas antes de excluir o curso para evitar violação de FK
        for (Matricula matricula : matriculaRepository.findByCursoId(id)) {
            certificadoRepository.findByMatriculaId(matricula.getId())
                    .ifPresent(certificadoRepository::delete);
            matricula.getRecursosConcluidos().clear();
            matriculaRepository.delete(matricula);
        }
        matriculaRepository.flush();
        cursoRepository.delete(curso);
    }

    @Transactional
    public RecursoEducacional adicionarRecurso(Long cursoId, CadastrarRecursoDTO dto) {
        Curso curso = buscarPorId(cursoId);

        RecursoEducacional recurso = new RecursoEducacional();
        recurso.setTitulo(dto.titulo());
        recurso.setNomeModulo(dto.nomeModulo());
        recurso.setTipo(dto.tipo());
        recurso.setUrlArquivo(dto.urlArquivo());
        recurso.setConteudoTexto(dto.conteudoTexto());
        recurso.setQuiz(dto.quiz());
        recurso.setOrdem(dto.ordem());
        recurso.setCurso(curso);
        recurso.validarConteudo();

        return recursoEducacionalRepository.save(recurso);
    }

    public List<RecursoEducacional> listarRecursosPorCurso(Long cursoId) {
        return recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);
    }

    @Transactional
    public RecursoEducacional atualizarRecurso(Long cursoId, Long recursoId, AtualizarRecursoDTO dto) {
        buscarPorId(cursoId);
        RecursoEducacional recurso = recursoEducacionalRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Módulo/recurso não encontrado com ID: " + recursoId));
        if (recurso.getCurso() == null || !recurso.getCurso().getId().equals(cursoId)) {
            throw new IllegalArgumentException("O módulo informado não pertence a este curso.");
        }
        recurso.atualizarConteudo(dto);
        return recursoEducacionalRepository.save(recurso);
    }

    @Transactional
    public void removerRecurso(Long cursoId, Long recursoId) {
        Curso curso = buscarPorId(cursoId);
        RecursoEducacional recurso = recursoEducacionalRepository.findById(recursoId)
                .orElseThrow(() -> new IllegalArgumentException("Módulo/recurso não encontrado com ID: " + recursoId));
        if (recurso.getCurso() == null || !recurso.getCurso().getId().equals(cursoId)) {
            throw new IllegalArgumentException("O módulo informado não pertence a este curso.");
        }

        // Remove avaliações, reportes e vínculos de progresso/matrícula da aula antes de excluir para evitar violação de FK
        avaliacaoAulaRepository.deleteByRecursoId(recursoId);
        reporteErroAulaRepository.deleteByRecursoId(recursoId);
        for (Matricula mat : matriculaRepository.findByCursoId(cursoId)) {
            boolean alterou = false;
            if (mat.getRecursosConcluidos() != null) {
                alterou |= mat.getRecursosConcluidos().removeIf(r -> r.getId() != null && r.getId().equals(recursoId));
            }
            if (mat.getProgressoAulas() != null) {
                alterou |= mat.getProgressoAulas().removeIf(p -> p.getRecursoId() != null && p.getRecursoId().equals(recursoId));
            }
            if (alterou) {
                matriculaRepository.save(mat);
            }
        }
        matriculaRepository.flush();

        curso.getRecursos().removeIf(r -> r.getId() != null && r.getId().equals(recursoId));
        recursoEducacionalRepository.delete(recurso);
        recursoEducacionalRepository.flush();

        List<RecursoEducacional> restantes = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);
        int novaOrdem = 1;
        for (RecursoEducacional item : restantes) {
            item.setOrdem(novaOrdem++);
        }
        recursoEducacionalRepository.saveAll(restantes);
    }
}
