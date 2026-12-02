package com.remixe.remixe.controller;

import com.remixe.remixe.dto.usuario.AlterarSenhaDTO;
import com.remixe.remixe.dto.usuario.AprovarFuncionarioDTO;
import com.remixe.remixe.dto.usuario.AtualizarUsuarioDTO;
import com.remixe.remixe.dto.usuario.AutoCadastroFuncionarioDTO;
import com.remixe.remixe.dto.usuario.LoginDTO;
import com.remixe.remixe.dto.usuario.RedefinirSenhaDTO;
import com.remixe.remixe.dto.usuario.SolicitarRecuperacaoDTO;
import com.remixe.remixe.dto.usuario.ValidarCodigoRecuperacaoDTO;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.service.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RequestMapping("/usuarios")
@RestController
@CrossOrigin(origins = "*")
public class UsuarioController {
    @Autowired
    UsuarioService service;

    @GetMapping
    public List<Usuario> listarTodos() {
        return service.listarTodos();
    }

    @GetMapping("/empresa/{empresaId}")
    public List<Usuario> listarPorEmpresa(@PathVariable Long empresaId) {
        return service.listarPorEmpresa(empresaId);
    }

    @PostMapping
    public Usuario salvar(@RequestBody Usuario usuario) {
        return service.salvar(usuario);
    }

    @PostMapping("/verificacao-email/solicitar")
    public ResponseEntity<?> solicitarVerificacaoEmail(@RequestBody Map<String, String> body) {
        try {
            String email = body != null ? body.get("email") : null;
            return ResponseEntity.ok(service.solicitarCodigoVerificacaoCadastro(email));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/verificacao-email/validar")
    public ResponseEntity<?> validarVerificacaoEmail(@RequestBody Map<String, String> body) {
        try {
            String email = body != null ? body.get("email") : null;
            String codigo = body != null ? body.get("codigo") : null;
            return ResponseEntity.ok(service.validarCodigoVerificacaoCadastro(email, codigo));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/autocadastro")
    public ResponseEntity<?> autoCadastrar(@RequestBody @Valid AutoCadastroFuncionarioDTO dto) {
        try {
            Usuario salvo = service.autoCadastrarFuncionario(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/aprovar")
    public ResponseEntity<?> aprovar(
            @PathVariable Long id,
            @RequestBody(required = false) AprovarFuncionarioDTO dto) {
        try {
            return ResponseEntity.ok(service.aprovar(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/inativar")
    public ResponseEntity<?> inativar(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(service.inativar(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> rejeitarOuExcluir(@PathVariable Long id) {
        try {
            service.rejeitarOuExcluir(id);
            return ResponseEntity.noContent().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody @Valid LoginDTO dto) {
        try {
            return ResponseEntity.ok(service.autenticar(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PutMapping("/{id}/perfil")
    public ResponseEntity<?> atualizarPerfil(
            @PathVariable Long id,
            @RequestBody @Valid AtualizarUsuarioDTO dto) {
        try {
            return ResponseEntity.ok(service.atualizarPerfil(id, dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @GetMapping(value = "/{id}/dados-aluno", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> obterDadosAluno(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(service.obterDadosAlunoJson(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("{\"erro\":\"Usuário não encontrado\"}");
        }
    }

    @PutMapping(
            value = "/{id}/dados-aluno",
            consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE
    )
    public ResponseEntity<String> salvarDadosAluno(
            @PathVariable Long id,
            @RequestBody String jsonBody) {
        try {
            return ResponseEntity.ok(service.salvarDadosAlunoJson(id, jsonBody));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("{\"erro\":\"Usuário não encontrado\"}");
        }
    }

    public record TelemetriaFormatoDTO(String formato, Integer segundos, Integer interacoes) {}

    @GetMapping("/{id}/perfil-aprendizagem")
    public ResponseEntity<?> obterPerfilAprendizagem(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(service.obterPerfilAprendizagem(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/{id}/telemetria-formato")
    public ResponseEntity<?> registrarTelemetriaFormato(
            @PathVariable Long id,
            @RequestBody TelemetriaFormatoDTO dto) {
        try {
            Map<String, Object> perfil = service.registrarTelemetriaFormato(
                    id,
                    dto != null ? dto.formato() : null,
                    dto != null ? dto.segundos() : 0,
                    dto != null ? dto.interacoes() : 0
            );
            return ResponseEntity.ok(perfil);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/senha")
    public ResponseEntity<?> alterarSenha(
            @PathVariable Long id,
            @RequestBody @Valid AlterarSenhaDTO dto) {
        try {
            service.alterarSenha(id, dto);
            return ResponseEntity.ok(Map.of("mensagem", "Senha atualizada com sucesso."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/recuperar-senha/solicitar")
    public ResponseEntity<?> solicitarRecuperacao(@RequestBody @Valid SolicitarRecuperacaoDTO dto) {
        try {
            return ResponseEntity.ok(service.solicitarRecuperacaoSenha(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/recuperar-senha/validar")
    public ResponseEntity<?> validarCodigo(@RequestBody @Valid ValidarCodigoRecuperacaoDTO dto) {
        try {
            return ResponseEntity.ok(service.validarCodigoRecuperacao(dto));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/recuperar-senha/redefinir")
    public ResponseEntity<?> redefinirSenha(@RequestBody @Valid RedefinirSenhaDTO dto) {
        try {
            Usuario usuario = service.redefinirSenhaComCodigo(dto);
            return ResponseEntity.ok(Map.of(
                    "mensagem", "Senha atualizada com sucesso.",
                    "usuario", usuario
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("erro", e.getMessage()));
        }
    }
}
