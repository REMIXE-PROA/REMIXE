package com.remixe.remixe.controller;

import com.remixe.remixe.dto.certificado.CertificadoPublicoDTO;
import com.remixe.remixe.dto.certificado.EmitirCertificadoDTO;
import com.remixe.remixe.dto.certificado.RevogarCertificadoDTO;
import com.remixe.remixe.service.CertificadoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/certificados")
@CrossOrigin(origins = "*")
public class CertificadoController {

    @Autowired
    private CertificadoService service;

    @GetMapping("/validar/{codigo}")
    public ResponseEntity<CertificadoPublicoDTO> validar(@PathVariable String codigo) {
        CertificadoPublicoDTO dto = service.validarPorCodigo(codigo);
        if ("NAO_ENCONTRADO".equals(dto.statusValidacao())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(dto);
        }
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/emitir")
    public ResponseEntity<?> emitir(@RequestBody EmitirCertificadoDTO dto) {
        try {
            if (dto == null) {
                return ResponseEntity.badRequest().body(Map.of("erro", "Dados de emissão inválidos."));
            }
            if (dto.matriculaId() != null) {
                return ResponseEntity.ok(service.emitirOuObterPorMatricula(dto.matriculaId()));
            }
            return ResponseEntity.ok(service.emitirOuObterPorAlunoECurso(dto.alunoId(), dto.cursoId()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/matricula/{matriculaId}")
    public ResponseEntity<?> obterPorMatricula(@PathVariable Long matriculaId) {
        try {
            return ResponseEntity.ok(service.emitirOuObterPorMatricula(matriculaId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/aluno/{alunoId}")
    public ResponseEntity<?> listarPorAluno(@PathVariable Long alunoId) {
        try {
            List<CertificadoPublicoDTO> lista = service.listarPorAluno(alunoId);
            return ResponseEntity.ok(lista);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/{codigo}/qrcode")
    public ResponseEntity<?> obterQrCode(
            @PathVariable String codigo,
            @RequestParam(required = false) String baseUrl,
            @RequestParam(defaultValue = "220") int tamanho
    ) {
        try {
            byte[] png = service.gerarQrCodePng(codigo, baseUrl, tamanho);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.IMAGE_PNG);
            headers.setCacheControl("public, max-age=3600");
            return new ResponseEntity<>(png, headers, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping("/{codigo}/pdf")
    public ResponseEntity<?> baixarPdf(
            @PathVariable String codigo,
            @RequestParam(required = false) String baseUrl
    ) {
        try {
            byte[] pdfBytes = service.gerarPdf(codigo, baseUrl);
            String codigoLimpo = codigo.trim().toUpperCase().replaceAll("[^A-Z0-9-]", "");

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_PDF);
            headers.setContentDisposition(
                    ContentDisposition.attachment()
                            .filename("Certificado-REMIXE-" + codigoLimpo + ".pdf")
                            .build()
            );
            return new ResponseEntity<>(pdfBytes, headers, HttpStatus.OK);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{codigo}/revogar")
    public ResponseEntity<?> revogar(
            @PathVariable String codigo,
            @RequestBody(required = false) RevogarCertificadoDTO dto
    ) {
        try {
            return ResponseEntity.ok(service.alterarRevogacao(codigo, true, dto != null ? dto.motivo() : null));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{codigo}/reativar")
    public ResponseEntity<?> reativar(@PathVariable String codigo) {
        try {
            return ResponseEntity.ok(service.alterarRevogacao(codigo, false, null));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }
}
