package com.remixe.remixe.service;

import com.remixe.remixe.dto.usuario.AlterarSenhaDTO;
import com.remixe.remixe.dto.usuario.AprovarFuncionarioDTO;
import com.remixe.remixe.dto.usuario.AtualizarUsuarioDTO;
import com.remixe.remixe.dto.usuario.AutoCadastroFuncionarioDTO;
import com.remixe.remixe.dto.usuario.LoginDTO;
import com.remixe.remixe.dto.usuario.RedefinirSenhaDTO;
import com.remixe.remixe.dto.usuario.SolicitarRecuperacaoDTO;
import com.remixe.remixe.dto.usuario.ValidarCodigoRecuperacaoDTO;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.NivelAcesso;
import com.remixe.remixe.repository.AvaliacaoAulaRepository;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.EmpresaRepository;
import com.remixe.remixe.repository.MatriculaRepository;
import com.remixe.remixe.repository.ReporteErroAulaRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class UsuarioService {
    private static final SecureRandom RANDOM_OTP = new SecureRandom();
    private static final int MAX_TENTATIVAS_CODIGO = 5;
    private static final int EXPIRACAO_CODIGO_MINUTOS = 15;

    private record OtpEmailRegistro(String codigo, LocalDateTime expiraEm, int tentativas, boolean verificado) {}
    private final Map<String, OtpEmailRegistro> cacheVerificacaoEmail = new ConcurrentHashMap<>();

    @Autowired
    UsuarioRepository repository;

    @Autowired
    EmpresaRepository empresaRepository;

    @Autowired
    MatriculaRepository matriculaRepository;

    @Autowired
    CursoRepository cursoRepository;

    @Autowired
    AvaliacaoAulaRepository avaliacaoAulaRepository;

    @Autowired
    ReporteErroAulaRepository reporteErroAulaRepository;

    @Autowired
    EmailService emailService;

    @Value("${app.demo-mode:true}")
    private boolean demoMode;

    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    @Transactional
    public void garantirSuperAdminFundadorPorEmpresa() {
        List<Empresa> empresas = empresaRepository.findAll();
        for (Empresa emp : empresas) {
            List<Usuario> daEmpresa = repository.findByEmpresaId(emp.getId());
            boolean jaTemSuperAdmin = daEmpresa.stream()
                    .anyMatch(u -> Boolean.TRUE.equals(u.getAtivo()) && u.getNivelAcesso() == NivelAcesso.SUPER_ADMIN);
            if (!jaTemSuperAdmin) {
                daEmpresa.stream()
                        .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && u.getNivelAcesso() == NivelAcesso.ADMIN)
                        .min(java.util.Comparator.comparing(Usuario::getId))
                        .ifPresent(fundador -> {
                            fundador.setNivelAcesso(NivelAcesso.SUPER_ADMIN);
                            repository.save(fundador);
                        });
            }
        }
    }

    public List<Usuario> listarTodos() {
        return repository.findAll();
    }

    public List<Usuario> listarPorEmpresa(Long empresaId) {
        return repository.findByEmpresaId(empresaId);
    }

    public Usuario salvar(Usuario usuario) {
        return repository.save(usuario);
    }

    public Map<String, Object> solicitarCodigoVerificacaoCadastro(String emailBruto) {
        String emailNormalizado = emailBruto == null ? "" : emailBruto.trim().toLowerCase();
        if (emailNormalizado.isEmpty() || !emailNormalizado.contains("@")) {
            throw new IllegalArgumentException("Informe um e-mail corporativo válido.");
        }
        if (repository.existsByEmailIgnoreCase(emailNormalizado)) {
            throw new IllegalArgumentException("Já existe uma conta cadastrada com este e-mail.");
        }

        String codigo = String.format("%06d", RANDOM_OTP.nextInt(1_000_000));
        cacheVerificacaoEmail.put(
                emailNormalizado,
                new OtpEmailRegistro(
                        codigo,
                        LocalDateTime.now().plusMinutes(EXPIRACAO_CODIGO_MINUTOS),
                        0,
                        false
                )
        );

        boolean enviadoPorEmail = emailService.enviarCodigoVerificacaoCadastro(emailNormalizado, codigo);
        Map<String, Object> resp = new HashMap<>();
        resp.put("mensagem", enviadoPorEmail
                ? "Código de verificação de 6 dígitos enviado para o seu e-mail."
                : "Código de verificação de 6 dígitos gerado.");
        resp.put("emailMascarado", mascararEmail(emailNormalizado));
        resp.put("expiraEmMinutos", EXPIRACAO_CODIGO_MINUTOS);
        resp.put("enviadoPorSmtp", enviadoPorEmail);
        if (!enviadoPorEmail) {
            resp.put("codigoDemonstracao", codigo);
        }
        return resp;
    }

    public Map<String, Object> validarCodigoVerificacaoCadastro(String emailBruto, String codigoInformado) {
        String emailNormalizado = emailBruto == null ? "" : emailBruto.trim().toLowerCase();
        String codigoLimpo = codigoInformado == null ? "" : codigoInformado.trim();
        OtpEmailRegistro reg = cacheVerificacaoEmail.get(emailNormalizado);
        if (reg == null) {
            throw new IllegalArgumentException("Solicite o código de verificação para este e-mail primeiro.");
        }
        if (LocalDateTime.now().isAfter(reg.expiraEm())) {
            cacheVerificacaoEmail.remove(emailNormalizado);
            throw new IllegalArgumentException("O código expirou. Solicite um novo código.");
        }
        if (reg.tentativas() >= MAX_TENTATIVAS_CODIGO) {
            cacheVerificacaoEmail.remove(emailNormalizado);
            throw new IllegalArgumentException("Limite de tentativas excedido. Solicite um novo código.");
        }
        if (!reg.codigo().equals(codigoLimpo)) {
            int novasTentativas = reg.tentativas() + 1;
            cacheVerificacaoEmail.put(
                    emailNormalizado,
                    new OtpEmailRegistro(reg.codigo(), reg.expiraEm(), novasTentativas, false)
            );
            throw new IllegalArgumentException("Código de verificação incorreto.");
        }
        cacheVerificacaoEmail.put(
                emailNormalizado,
                new OtpEmailRegistro(reg.codigo(), reg.expiraEm(), reg.tentativas(), true)
        );
        return Map.of("valido", true, "mensagem", "E-mail corporativo confirmado com sucesso!");
    }

    /**
     * Registra o autocadastro público de funcionário como inativo (pendente de aprovação)
     * e com perfil inicial ALUNO.
     */
    @Transactional
    public Usuario autoCadastrarFuncionario(AutoCadastroFuncionarioDTO dto) {
        String emailNormalizado = dto.email().trim().toLowerCase();
        if (repository.existsByEmailIgnoreCase(emailNormalizado)) {
            throw new IllegalArgumentException("Já existe uma conta cadastrada com este e-mail.");
        }

        String cpfLimpo = (dto.cpf() != null && !dto.cpf().isBlank()) ? dto.cpf().trim() : null;
        if (cpfLimpo != null && repository.existsByCpf(cpfLimpo)) {
            throw new IllegalArgumentException("Já existe um funcionário cadastrado com este CPF.");
        }

        validarRequisitosSenhaCorporativa(dto.senha());

        Empresa empresa = empresaRepository.findById(dto.empresaId())
                .orElseThrow(() -> new IllegalArgumentException("Empresa não encontrada."));

        Usuario usuario = new Usuario();
        usuario.setNome(dto.nome().trim());
        usuario.setEmail(emailNormalizado);
        usuario.setCpf(cpfLimpo);
        usuario.setTelefone(dto.telefone() != null && !dto.telefone().isBlank() ? dto.telefone().trim() : null);
        usuario.setCargo(dto.cargo() != null && !dto.cargo().isBlank() ? dto.cargo().trim() : null);
        usuario.setMatricula(dto.matricula() != null && !dto.matricula().isBlank() ? dto.matricula().trim() : null);
        usuario.setDepartamento(dto.departamento());
        usuario.setEmpresa(empresa);
        usuario.setSenha(dto.senha());
        usuario.setNivelAcesso(NivelAcesso.ALUNO);
        usuario.setAtivo(false);

        return repository.save(usuario);
    }

    @Transactional
    public Usuario aprovar(Long id, AprovarFuncionarioDTO dto) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Funcionário não encontrado."));

        boolean estavaInativo = !Boolean.TRUE.equals(usuario.getAtivo());
        if (estavaInativo && usuario.getEmpresa() != null) {
            Empresa emp = usuario.getEmpresa();
            int ativosEmpresa = (int) repository.findByEmpresaId(emp.getId()).stream()
                    .filter(u -> Boolean.TRUE.equals(u.getAtivo()))
                    .count();
            if (emp.getLimiteUsuarios() != null
                    && emp.getLimiteUsuarios() > 0
                    && !Boolean.TRUE.equals(emp.possuiLimiteDisponivel(ativosEmpresa))) {
                throw new IllegalStateException(
                        "Limite de licenças do plano atingido (" + ativosEmpresa + "/" + emp.getLimiteUsuarios()
                                + "). Suspenda um acesso inativo ou faça upgrade do plano."
                );
            }
        }

        usuario.setAtivo(true);
        if (dto != null) {
            if (dto.departamento() != null) {
                usuario.setDepartamento(dto.departamento());
            }
            if (dto.nivelAcesso() != null) {
                usuario.setNivelAcesso(dto.nivelAcesso());
            }
            if (dto.cargo() != null) {
                usuario.setCargo(dto.cargo().isBlank() ? null : dto.cargo().trim());
            }
            if (dto.matricula() != null) {
                usuario.setMatricula(dto.matricula().isBlank() ? null : dto.matricula().trim());
            }
        }
        Usuario salvo = repository.save(usuario);
        if (estavaInativo) {
            String nomeEmpresa = salvo.getEmpresa() != null
                    ? (salvo.getEmpresa().getNomeFantasia() != null
                            ? salvo.getEmpresa().getNomeFantasia()
                            : salvo.getEmpresa().getRazaoSocial())
                    : "REMIXE";
            emailService.enviarNotificacaoAprovacaoContaAsync(
                    salvo.getEmail(),
                    salvo.getNome(),
                    nomeEmpresa,
                    salvo.getNivelAcesso() != null ? salvo.getNivelAcesso().name() : "ALUNO"
            );
        }
        return salvo;
    }

    @Transactional
    public Usuario inativar(Long id) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Funcionário não encontrado."));
        usuario.setAtivo(false);
        return repository.save(usuario);
    }

    @Transactional
    public void rejeitarOuExcluir(Long id) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Funcionário não encontrado."));
        if (!matriculaRepository.findByAlunoId(id).isEmpty() || cursoRepository.existsByAutorId(id)) {
            usuario.setAtivo(false);
            repository.save(usuario);
            return;
        }
        avaliacaoAulaRepository.deleteByAlunoId(id);
        reporteErroAulaRepository.desvincularResolvidoPor(id);
        reporteErroAulaRepository.deleteByAlunoId(id);
        repository.delete(usuario);
    }

    @Transactional
    public Usuario autenticar(LoginDTO dto) {
        Usuario usuario = repository.findByEmail(dto.email())
                .orElseThrow(() -> new IllegalArgumentException("E-mail ou senha inválidos."));

        if (!Usuario.verificarSenha(dto.senha(), usuario.getSenha())) {
            throw new IllegalArgumentException("E-mail ou senha inválidos.");
        }

        if (!Boolean.TRUE.equals(usuario.getAtivo())) {
            throw new IllegalStateException("Seu cadastro está aguardando aprovação do administrador da empresa.");
        }

        if (!Usuario.ehSenhaCriptografada(usuario.getSenha())) {
            usuario.setSenha(Usuario.criptografarSenhaSeNecessario(dto.senha()));
            repository.save(usuario);
        }

        usuario.setToken(Usuario.gerarTokenSessao(usuario));
        return usuario;
    }

    @Transactional
    public Usuario atualizarPerfil(Long id, AtualizarUsuarioDTO dto) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));

        String emailNormalizado = dto.email().trim().toLowerCase();
        repository.findByEmail(emailNormalizado).ifPresent(outro -> {
            if (!outro.getId().equals(id)) {
                throw new IllegalArgumentException("Este e-mail já está em uso por outro usuário.");
            }
        });

        AtualizarUsuarioDTO sanitizado = new AtualizarUsuarioDTO(
                dto.nome().trim(),
                emailNormalizado,
                dto.telefone() != null && !dto.telefone().isBlank() ? dto.telefone().trim() : null,
                dto.fotoPerfil()
        );
        usuario.atualizarDados(sanitizado);
        Usuario salvo = repository.save(usuario);
        salvo.setToken(Usuario.gerarTokenSessao(salvo));
        return salvo;
    }

    @Transactional
    public void alterarSenha(Long id, AlterarSenhaDTO dto) {
        validarRequisitosSenhaCorporativa(dto.novaSenha());
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));
        usuario.atualizarSenha(dto);
        repository.save(usuario);
    }

    @Transactional(readOnly = true)
    public String obterDadosAlunoJson(Long id) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));
        String json = usuario.getPreferenciasJson();
        return (json != null && !json.isBlank()) ? json : "{}";
    }

    @Transactional
    public String salvarDadosAlunoJson(Long id, String jsonPayload) {
        Usuario usuario = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));
        usuario.setPreferenciasJson(jsonPayload != null ? jsonPayload : "{}");
        repository.save(usuario);
        return usuario.getPreferenciasJson();
    }

    @Transactional
    public Map<String, Object> solicitarRecuperacaoSenha(SolicitarRecuperacaoDTO dto) {
        String emailNormalizado = dto.email().trim().toLowerCase();
        Usuario usuario = repository.findByEmailIgnoreCase(emailNormalizado)
                .orElseThrow(() -> new IllegalArgumentException("Nenhuma conta encontrada para este e-mail corporativo."));

        if (!Boolean.TRUE.equals(usuario.getAtivo())) {
            throw new IllegalStateException("Seu cadastro aguarda aprovação do administrador da empresa.");
        }

        String codigo = String.format("%06d", RANDOM_OTP.nextInt(1_000_000));
        usuario.setCodigoRecuperacao(codigo);
        usuario.setCodigoRecuperacaoExpiraEm(LocalDateTime.now().plusMinutes(EXPIRACAO_CODIGO_MINUTOS));
        usuario.setTentativasCodigoRecuperacao(0);
        repository.save(usuario);

        boolean enviadoPorSmtp = emailService.enviarCodigoRecuperacaoSenha(
                emailNormalizado,
                usuario.getNome(),
                codigo
        );

        Map<String, Object> resposta = new HashMap<>();
        resposta.put("mensagem", enviadoPorSmtp
                ? "Código de verificação de 6 dígitos enviado para o seu e-mail."
                : "Código de verificação de 6 dígitos gerado.");
        resposta.put("emailMascarado", mascararEmail(emailNormalizado));
        resposta.put("expiraEmMinutos", EXPIRACAO_CODIGO_MINUTOS);
        resposta.put("enviadoPorSmtp", enviadoPorSmtp);
        if (!enviadoPorSmtp) {
            System.out.println("[REMIXE-AUTH] Código de recuperação para " + emailNormalizado + ": " + codigo);
            resposta.put("codigoDemonstracao", codigo);
        }
        return resposta;
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Map<String, Object> validarCodigoRecuperacao(ValidarCodigoRecuperacaoDTO dto) {
        String emailNormalizado = dto.email().trim().toLowerCase();
        Usuario usuario = repository.findByEmailIgnoreCase(emailNormalizado)
                .orElseThrow(() -> new IllegalArgumentException("Conta não encontrada para este e-mail."));

        verificarCodigoOrThrow(usuario, dto.codigo());
        return Map.of(
                "valido", true,
                "mensagem", "Código verificado com sucesso."
        );
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Usuario redefinirSenhaComCodigo(RedefinirSenhaDTO dto) {
        String emailNormalizado = dto.email().trim().toLowerCase();
        Usuario usuario = repository.findByEmailIgnoreCase(emailNormalizado)
                .orElseThrow(() -> new IllegalArgumentException("Conta não encontrada para este e-mail."));

        if (!Boolean.TRUE.equals(usuario.getAtivo())) {
            throw new IllegalStateException("Seu cadastro aguarda aprovação do administrador da empresa.");
        }

        verificarCodigoOrThrow(usuario, dto.codigo());
        validarRequisitosSenhaCorporativa(dto.novaSenha());

        usuario.setSenha(dto.novaSenha());
        usuario.setCodigoRecuperacao(null);
        usuario.setCodigoRecuperacaoExpiraEm(null);
        usuario.setTentativasCodigoRecuperacao(0);
        Usuario salvo = repository.save(usuario);
        salvo.setToken(Usuario.gerarTokenSessao(salvo));
        return salvo;
    }

    private void verificarCodigoOrThrow(Usuario usuario, String codigoInformado) {
        String codigoLimpo = codigoInformado == null ? "" : codigoInformado.trim();
        if (usuario.getCodigoRecuperacao() == null || usuario.getCodigoRecuperacaoExpiraEm() == null) {
            throw new IllegalArgumentException("Nenhum código de recuperação ativo. Solicite um novo código.");
        }

        if (LocalDateTime.now().isAfter(usuario.getCodigoRecuperacaoExpiraEm())) {
            usuario.setCodigoRecuperacao(null);
            usuario.setCodigoRecuperacaoExpiraEm(null);
            repository.save(usuario);
            throw new IllegalArgumentException("O código expirou. Clique em Reenviar Código para gerar um novo.");
        }

        int tentativas = usuario.getTentativasCodigoRecuperacao() == null
                ? 0
                : usuario.getTentativasCodigoRecuperacao();
        if (tentativas >= MAX_TENTATIVAS_CODIGO) {
            usuario.setCodigoRecuperacao(null);
            usuario.setCodigoRecuperacaoExpiraEm(null);
            repository.save(usuario);
            throw new IllegalArgumentException("Limite de tentativas excedido. Solicite um novo código.");
        }

        if (!usuario.getCodigoRecuperacao().equals(codigoLimpo)) {
            int novoTotal = tentativas + 1;
            usuario.setTentativasCodigoRecuperacao(novoTotal);
            repository.save(usuario);
            int restantes = MAX_TENTATIVAS_CODIGO - novoTotal;
            throw new IllegalArgumentException(
                    restantes > 0
                            ? "Código incorreto. Restam " + restantes + " tentativa(s)."
                            : "Código incorreto. Solicite um novo código."
            );
        }
    }

    private void validarRequisitosSenhaCorporativa(String senha) {
        if (senha == null || senha.length() < 8) {
            throw new IllegalArgumentException("A senha deve ter no mínimo 8 caracteres.");
        }
        boolean temMaiuscula = senha.chars().anyMatch(Character::isUpperCase);
        boolean temMinuscula = senha.chars().anyMatch(Character::isLowerCase);
        boolean temNumero = senha.chars().anyMatch(Character::isDigit);
        boolean temSimbolo = senha.chars().anyMatch(c -> !Character.isLetterOrDigit(c));

        if (!temMaiuscula || !temMinuscula || !temNumero || !temSimbolo) {
            throw new IllegalArgumentException(
                    "A senha deve conter letras maiúsculas, minúsculas, ao menos um número e um símbolo especial."
            );
        }
    }

    private String mascararEmail(String email) {
        int arroba = email.indexOf('@');
        if (arroba <= 1) return email;
        String prefixo = email.substring(0, arroba);
        String dominio = email.substring(arroba);
        String visivel = prefixo.length() <= 3 ? prefixo.substring(0, 1) : prefixo.substring(0, 3);
        return visivel + "***" + dominio;
    }
}
