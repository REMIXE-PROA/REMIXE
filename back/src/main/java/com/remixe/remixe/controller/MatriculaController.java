package com.remixe.remixe.controller;

import com.remixe.remixe.dto.matricula.CadastrarMatriculaDTO;
import com.remixe.remixe.dto.matricula.DesbloquearQuizDTO;
import com.remixe.remixe.dto.matricula.RegistrarProgressoDTO;
import com.remixe.remixe.dto.matricula.RegistrarTentativaQuizDTO;
import com.remixe.remixe.dto.matricula.ResponderQuizDTO;
import com.remixe.remixe.dto.matricula.SalvarTempoVideoDTO;
import com.remixe.remixe.model.Matricula;
import com.remixe.remixe.service.MatriculaService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/matriculas")
@CrossOrigin(origins = "*")
public class MatriculaController {

    @Autowired
    private MatriculaService service;

    @GetMapping
    public List<Matricula> listarTodas() {
        return service.listarTodas();
    }

    @GetMapping("/empresa/{empresaId}")
    public List<Matricula> listarPorEmpresa(@PathVariable Long empresaId) {
        return service.listarPorEmpresa(empresaId);
    }

    @GetMapping("/aluno/{alunoId}")
    public List<Matricula> listarPorAluno(@PathVariable Long alunoId) {
        return service.listarPorAluno(alunoId);
    }

    @PostMapping
    public ResponseEntity<?> matricular(@RequestBody @Valid CadastrarMatriculaDTO dto) {
        try {
            Matricula matricula = service.matricular(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(matricula);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/progresso")
    public ResponseEntity<?> registrarProgresso(
            @PathVariable Long id,
            @RequestBody @Valid RegistrarProgressoDTO dto) {
        try {
            return ResponseEntity.ok(service.registrarProgresso(id, dto.percentual()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/{id}/recursos/{recursoId}/concluir")
    public ResponseEntity<?> concluirRecurso(
            @PathVariable Long id,
            @PathVariable Long recursoId) {
        try {
            return ResponseEntity.ok(service.concluirRecurso(id, recursoId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/{id}/recursos/{recursoId}/responder-quiz")
    public ResponseEntity<?> responderQuiz(
            @PathVariable Long id,
            @PathVariable Long recursoId,
            @RequestBody @Valid ResponderQuizDTO dto) {
        try {
            return ResponseEntity.ok(service.responderQuiz(id, recursoId, dto.indiceEscolhido()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/{id}/quiz/tentativa")
    public ResponseEntity<?> registrarTentativaQuiz(
            @PathVariable Long id,
            @RequestBody @Valid RegistrarTentativaQuizDTO dto) {
        try {
            return ResponseEntity.ok(service.registrarTentativaQuiz(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/{id}/quiz/desbloquear")
    public ResponseEntity<?> desbloquearRevisaoQuiz(
            @PathVariable Long id,
            @RequestBody @Valid DesbloquearQuizDTO dto) {
        try {
            return ResponseEntity.ok(service.desbloquearRevisaoQuiz(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/aulas/{recursoId}/tempo")
    public ResponseEntity<?> salvarTempoVideo(
            @PathVariable Long id,
            @PathVariable Long recursoId,
            @RequestBody(required = false) SalvarTempoVideoDTO dto) {
        try {
            double segundos = dto != null && dto.tempoSegundos() != null ? dto.tempoSegundos() : 0.0;
            return ResponseEntity.ok(service.salvarTempoVideo(id, recursoId, segundos));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/trancar")
    public ResponseEntity<Matricula> trancar(@PathVariable Long id) {
        return ResponseEntity.ok(service.trancar(id));
    }
}
