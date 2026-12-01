package com.remixe.remixe.controller;

import com.remixe.remixe.dto.curso.AtualizarCursoDTO;
import com.remixe.remixe.dto.curso.AtualizarRecursoDTO;
import com.remixe.remixe.dto.curso.CadastrarCursoDTO;
import com.remixe.remixe.dto.curso.CadastrarRecursoDTO;
import com.remixe.remixe.dto.curso.GerarShortsYoutubeDTO;
import com.remixe.remixe.dto.curso.PublicarCursoVideoDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.service.CursoService;
import com.remixe.remixe.service.ProgressoCriacaoCursoService;
import com.remixe.remixe.service.YoutubeShortsService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/cursos")
@CrossOrigin(origins = "*")
public class CursoController {

    @Autowired
    private CursoService service;

    @Autowired
    private YoutubeShortsService youtubeShortsService;

    @Autowired
    private ProgressoCriacaoCursoService progressoCriacaoCursoService;

    @GetMapping
    public List<Curso> listarTodos(
            @RequestParam(required = false, defaultValue = "false") boolean apenasAtivos) {
        List<Curso> lista = service.listarTodos();
        if (apenasAtivos) {
            return lista.stream().filter(c -> Boolean.TRUE.equals(c.getAtivo())).toList();
        }
        return lista;
    }

    @GetMapping("/empresa/{empresaId:[0-9]+}")
    public List<Curso> listarPorEmpresa(
            @PathVariable Long empresaId,
            @RequestParam(required = false, defaultValue = "false") boolean apenasAtivos) {
        List<Curso> lista = service.listarPorEmpresa(empresaId);
        if (apenasAtivos) {
            return lista.stream().filter(c -> Boolean.TRUE.equals(c.getAtivo())).toList();
        }
        return lista;
    }

    @GetMapping("/{id:[0-9]+}")
    public ResponseEntity<Curso> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscarPorId(id));
    }

    @PostMapping
    public ResponseEntity<?> salvar(@RequestBody @Valid CadastrarCursoDTO dto) {
        try {
            Curso cursoSalvo = service.salvar(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(cursoSalvo);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PutMapping("/{id:[0-9]+}")
    public ResponseEntity<?> atualizar(
            @PathVariable Long id,
            @RequestBody @Valid AtualizarCursoDTO dto) {
        try {
            return ResponseEntity.ok(service.atualizar(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @DeleteMapping("/{id:[0-9]+}")
    public ResponseEntity<Void> excluir(@PathVariable Long id) {
        service.excluir(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id:[0-9]+}/recursos")
    public ResponseEntity<RecursoEducacional> adicionarRecurso(
            @PathVariable Long id,
            @RequestBody @Valid CadastrarRecursoDTO dto) {
        RecursoEducacional recurso = service.adicionarRecurso(id, dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(recurso);
    }

    @GetMapping("/{id:[0-9]+}/recursos")
    public List<RecursoEducacional> listarRecursos(@PathVariable Long id) {
        return service.listarRecursosPorCurso(id);
    }

    @PutMapping("/{id:[0-9]+}/recursos/{recursoId:[0-9]+}")
    public ResponseEntity<?> atualizarRecurso(
            @PathVariable Long id,
            @PathVariable Long recursoId,
            @RequestBody @Valid AtualizarRecursoDTO dto) {
        try {
            RecursoEducacional atualizado = service.atualizarRecurso(id, recursoId, dto);
            return ResponseEntity.ok(atualizado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @DeleteMapping("/{id:[0-9]+}/recursos/{recursoId:[0-9]+}")
    public ResponseEntity<?> removerRecurso(
            @PathVariable Long id,
            @PathVariable Long recursoId) {
        try {
            service.removerRecurso(id, recursoId);
            return ResponseEntity.noContent().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/criacao-progresso/{jobId}")
    public ResponseEntity<ProgressoCriacaoCursoService.EstadoCriacaoCurso> consultarProgressoCriacao(
            @PathVariable String jobId) {
        return ResponseEntity.ok(progressoCriacaoCursoService.consultar(jobId));
    }

    @PostMapping("/publicar-por-video")
    public ResponseEntity<?> publicarCursoPorVideo(
            @RequestBody @Valid PublicarCursoVideoDTO dto,
            @RequestParam(value = "jobId", required = false) String jobId,
            @RequestParam(value = "async", defaultValue = "false") boolean async) {
        if (async) {
            String finalJobId = (jobId != null && !jobId.isBlank())
                    ? jobId
                    : "job-" + System.currentTimeMillis();
            progressoCriacaoCursoService.iniciar(
                    finalJobId,
                    "VIDEO",
                    dto.numClips() != null && dto.numClips() > 0 ? dto.numClips() : null,
                    "Preparando análise inteligente do vídeo..."
            );
            progressoCriacaoCursoService.executarEmBackground(
                    finalJobId,
                    () -> youtubeShortsService.publicarCursoPorVideo(dto, finalJobId)
            );
            return ResponseEntity.accepted().body(Map.of(
                    "jobId", finalJobId,
                    "status", "PROCESSANDO"
            ));
        }
        Curso curso = youtubeShortsService.publicarCursoPorVideo(dto, jobId);
        return ResponseEntity.status(HttpStatus.CREATED).body(curso);
    }

    @PostMapping("/{id:[0-9]+}/recursos/youtube")
    public ResponseEntity<List<RecursoEducacional>> gerarRecursosDoYoutube(
            @PathVariable Long id,
            @RequestBody @Valid GerarShortsYoutubeDTO dto) {
        List<RecursoEducacional> recursos = youtubeShortsService.gerarESalvarShorts(id, dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(recursos);
    }

    @GetMapping("/{id:[0-9]+}/opcoes-capa")
    public ResponseEntity<List<Map<String, String>>> listarOpcoesCapa(@PathVariable Long id) {
        return ResponseEntity.ok(youtubeShortsService.listarOuGerarOpcoesCapaCurso(id));
    }

    @PostMapping("/{id:[0-9]+}/capturar-capa-frame")
    public ResponseEntity<?> capturarCapaFrame(
            @PathVariable Long id,
            @RequestParam(value = "segundo", defaultValue = "10") double segundo,
            @RequestParam(value = "recursoId", required = false) Long recursoId) {
        try {
            return ResponseEntity.ok(youtubeShortsService.capturarCapaDeFrameDoCurso(id, segundo, recursoId));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/sincronizar-capas")
    public ResponseEntity<Map<String, Object>> sincronizarCapas() {
        return ResponseEntity.ok(youtubeShortsService.sincronizarCapasDeTodosOsCursos());
    }

    @PostMapping("/{id:[0-9]+}/gerar-capa-editorial")
    public ResponseEntity<?> gerarCapaEditorial(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(youtubeShortsService.regerarCapaEditorialParaCurso(id));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }
}
