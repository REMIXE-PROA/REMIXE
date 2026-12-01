package com.remixe.remixe.controller;

import com.remixe.remixe.dto.feedback.*;
import com.remixe.remixe.service.FeedbackAulaService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/feedbacks")
@CrossOrigin(origins = "*")
public class FeedbackAulaController {

    @Autowired
    private FeedbackAulaService service;

    @GetMapping("/curso/{cursoId:[0-9]+}/aluno/{alunoId:[0-9]+}")
    public ResponseEntity<?> listarFeedbackAluno(
            @PathVariable Long cursoId,
            @PathVariable Long alunoId
    ) {
        try {
            return ResponseEntity.ok(service.listarFeedbackAlunoNoCurso(cursoId, alunoId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/avaliacoes")
    public ResponseEntity<?> salvarAvaliacao(@RequestBody @Valid SalvarAvaliacaoAulaDTO dto) {
        try {
            return ResponseEntity.ok(service.salvarAvaliacao(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/reportes")
    public ResponseEntity<?> criarReporte(@RequestBody @Valid CriarReporteErroDTO dto) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(service.criarReporte(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/gestor")
    public ResponseEntity<?> listarPainelGestor(
            @RequestParam Long usuarioId,
            @RequestParam(required = false) Long empresaId
    ) {
        try {
            return ResponseEntity.ok(service.listarPainelGestor(usuarioId, empresaId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/reportes/{id:[0-9]+}/status")
    public ResponseEntity<?> atualizarStatusReporte(
            @PathVariable Long id,
            @RequestBody @Valid AtualizarStatusReporteDTO dto
    ) {
        try {
            return ResponseEntity.ok(service.atualizarStatusReporte(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }
}
