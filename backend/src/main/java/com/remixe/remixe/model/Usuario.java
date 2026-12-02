package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.remixe.remixe.dto.usuario.AlterarSenhaDTO;
import com.remixe.remixe.dto.usuario.AtualizarUsuarioAdminDTO;
import com.remixe.remixe.dto.usuario.AtualizarUsuarioDTO;
import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Entity
@Table(name = "tb_usuario")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nome;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(unique = true)
    private String cpf;

    private String telefone;

    private String cargo;

    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(nullable = false)
    private String senha;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id", nullable = false)
    private Empresa empresa;

    @Column(nullable = false)
    private Boolean ativo = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Departamento departamento;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataCriacao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private NivelAcesso nivelAcesso;

    private String matricula;

    @Column(columnDefinition = "LONGTEXT")
    private String fotoPerfil;

    @JsonIgnore
    @Column(columnDefinition = "LONGTEXT")
    private String preferenciasJson;

    @JsonIgnore
    @Column(columnDefinition = "LONGTEXT")
    private String telemetriaFormatosJson;

    @JsonIgnore
    private String codigoRecuperacao;

    @JsonIgnore
    private LocalDateTime codigoRecuperacaoExpiraEm;

    @JsonIgnore
    private Integer tentativasCodigoRecuperacao = 0;

    @Transient
    private String token;

    private static final String[] FORMATOS_RASTREADOS = {
            "VIDEO", "APRESENTACAO", "RESUMO_PDF", "AUDIO", "DOCUMENTACAO", "TUTOR_IA"
    };

    public static Map<String, Integer> extrairMapaTelemetria(String json) {
        Map<String, Integer> mapa = new LinkedHashMap<>();
        for (String f : FORMATOS_RASTREADOS) {
            mapa.put(f, 0);
        }
        if (json == null || json.isBlank()) {
            return mapa;
        }
        for (String f : FORMATOS_RASTREADOS) {
            Pattern p = Pattern.compile("\"" + f + "\"\\s*:\\s*(\\d+)");
            Matcher m = p.matcher(json);
            if (m.find()) {
                try {
                    mapa.put(f, Math.max(0, Integer.parseInt(m.group(1))));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return mapa;
    }

    public static String serializarMapaTelemetria(Map<String, Integer> mapa) {
        StringBuilder sb = new StringBuilder("{");
        boolean primeiro = true;
        for (String f : FORMATOS_RASTREADOS) {
            if (!primeiro) sb.append(",");
            primeiro = false;
            int val = Math.max(0, mapa.getOrDefault(f, 0));
            sb.append("\"").append(f).append("\":").append(val);
        }
        sb.append("}");
        return sb.toString();
    }

    public static String atualizarTelemetriaJson(String jsonAtual, String formatoBruto, int segundosDelta, int interacoesDelta) {
        Map<String, Integer> mapa = extrairMapaTelemetria(jsonAtual);
        String fmt = normalizarChaveFormato(formatoBruto);
        if (fmt != null) {
            int peso = Math.max(0, segundosDelta) + (Math.max(0, interacoesDelta) * 35);
            mapa.put(fmt, Math.min(999_999, mapa.getOrDefault(fmt, 0) + peso));
        }
        return serializarMapaTelemetria(mapa);
    }

    public static String normalizarChaveFormato(String raw) {
        if (raw == null) return null;
        String u = raw.trim().toUpperCase();
        return switch (u) {
            case "VIDEO", "ORIGINAL", "SHORTS" -> "VIDEO";
            case "APRESENTACAO", "ORGANIZACAO", "SLIDES" -> "APRESENTACAO";
            case "RESUMO_PDF", "RESUMO", "REVISAO", "PDF" -> "RESUMO_PDF";
            case "AUDIO", "PODCAST", "MP3" -> "AUDIO";
            case "DOCUMENTACAO", "DOC", "TRANSCRICAO" -> "DOCUMENTACAO";
            case "TUTOR_IA", "TUTOR" -> "TUTOR_IA";
            default -> null;
        };
    }

    @JsonProperty("perfilAprendizagem")
    public Map<String, Object> getPerfilAprendizagem() {
        return calcularPerfilAprendizagem(this.telemetriaFormatosJson);
    }

    public static Map<String, Object> calcularPerfilAprendizagem(String json) {
        Map<String, Integer> segundos = extrairMapaTelemetria(json);
        int somaTotal = 0;
        String dominante = "EM_DESCOBERTA";
        int maiorValor = 0;

        for (Map.Entry<String, Integer> entry : segundos.entrySet()) {
            int v = entry.getValue() != null ? entry.getValue() : 0;
            somaTotal += v;
            if (v > maiorValor) {
                maiorValor = v;
                dominante = entry.getKey();
            }
        }

        Map<String, Integer> distribuicao = new LinkedHashMap<>();
        for (String f : FORMATOS_RASTREADOS) {
            int pct = somaTotal > 0 ? Math.round((segundos.getOrDefault(f, 0) * 100.0f) / somaTotal) : 0;
            distribuicao.put(f, pct);
        }

        if (somaTotal < 15) {
            dominante = "EM_DESCOBERTA";
        }

        String rotulo = switch (dominante) {
            case "VIDEO" -> "Vídeo";
            case "APRESENTACAO" -> "Apresentação (Slides)";
            case "RESUMO_PDF" -> "Resumo em PDF";
            case "AUDIO" -> "Áudio Narrado";
            case "DOCUMENTACAO" -> "Documentação Técnica";
            case "TUTOR_IA" -> "Tutor IA";
            default -> "Em descoberta";
        };

        String icone = switch (dominante) {
            case "VIDEO" -> "video";
            case "APRESENTACAO" -> "slides";
            case "RESUMO_PDF" -> "pdf";
            case "AUDIO" -> "audio";
            case "DOCUMENTACAO" -> "doc";
            case "TUTOR_IA" -> "tutor";
            default -> "sparkles";
        };

        String estiloCognitivo = switch (dominante) {
            case "VIDEO" -> "Visual-Dinâmico";
            case "APRESENTACAO" -> "Visual-Estruturado";
            case "RESUMO_PDF" -> "Leitor Sintético";
            case "AUDIO" -> "Auditivo";
            case "DOCUMENTACAO" -> "Leitor Analítico";
            case "TUTOR_IA" -> "Aprendiz Interativo";
            default -> "Multimodal em calibração";
        };

        String abaRecomendada = switch (dominante) {
            case "APRESENTACAO" -> "organizacao";
            case "RESUMO_PDF", "AUDIO" -> "revisao";
            case "DOCUMENTACAO" -> "documentacao";
            case "TUTOR_IA" -> "tutor";
            default -> "original";
        };

        int pctDominante = somaTotal >= 15 ? distribuicao.getOrDefault(dominante, 0) : 0;

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("formatoPreferido", dominante);
        resultado.put("rotuloFormato", rotulo);
        resultado.put("iconeFormato", icone);
        resultado.put("estiloCognitivo", estiloCognitivo);
        resultado.put("abaRecomendada", abaRecomendada);
        resultado.put("percentualDominante", pctDominante);
        resultado.put("totalSegundosEngajamento", somaTotal);
        resultado.put("distribuicao", distribuicao);
        resultado.put("segundosPorFormato", segundos);
        return resultado;
    }

    private static final String PREFIXO_HASH_PBKDF2 = "$pbkdf2$";
    private static final int ITERACOES_PBKDF2 = 65536;
    private static final int TAMANHO_CHAVE_BITS = 256;
    private static final SecureRandom RANDOM_SALT = new SecureRandom();
    private static final String SEGREDO_HMAC_PADRAO =
            System.getenv().getOrDefault("APP_JWT_SECRET", "remixe-corporativo-hmac-secret-key-2026");

    public static String gerarTokenSessao(Usuario usuario) {
        if (usuario == null || usuario.getId() == null) return null;
        try {
            long empId = (usuario.getEmpresa() != null && usuario.getEmpresa().getId() != null)
                    ? usuario.getEmpresa().getId()
                    : 0L;
            String nivel = usuario.getNivelAcesso() != null ? usuario.getNivelAcesso().name() : "ALUNO";
            long expMs = System.currentTimeMillis() + (7L * 24 * 60 * 60 * 1000);
            String payload = usuario.getId() + ":" + empId + ":" + nivel + ":" + expMs;
            String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SEGREDO_HMAC_PADRAO.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] sig = mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
            String sigB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(sig);
            return payloadB64 + "." + sigB64;
        } catch (Exception e) {
            return null;
        }
    }

    public record TokenPayload(Long usuarioId, Long empresaId, String nivelAcesso) {}

    public static TokenPayload validarTokenSessao(String token) {
        if (token == null || token.isBlank() || !token.contains(".")) {
            return null;
        }
        try {
            String[] partes = token.trim().split("\\.", 2);
            if (partes.length != 2) return null;
            String payloadB64 = partes[0];
            String sigB64 = partes[1];

            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SEGREDO_HMAC_PADRAO.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] esperado = mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
            byte[] recebido = Base64.getUrlDecoder().decode(sigB64);
            if (!MessageDigest.isEqual(esperado, recebido)) {
                return null;
            }

            String payload = new String(Base64.getUrlDecoder().decode(payloadB64), StandardCharsets.UTF_8);
            String[] campos = payload.split(":");
            if (campos.length < 4) return null;

            long usuarioId = Long.parseLong(campos[0]);
            long empresaId = Long.parseLong(campos[1]);
            String nivel = campos[2];
            long expMs = Long.parseLong(campos[3]);
            if (expMs <= System.currentTimeMillis()) {
                return null;
            }
            return new TokenPayload(usuarioId, empresaId, nivel);
        } catch (Exception e) {
            return null;
        }
    }

    @PrePersist
    public void prePersist() {
        this.dataCriacao = LocalDateTime.now();
        if (this.ativo == null) {
            this.ativo = true;
        }
        if (this.departamento == null) {
            this.departamento = Departamento.ADMINISTRATIVO;
        }
        if (this.nivelAcesso == null) {
            this.nivelAcesso = NivelAcesso.ALUNO;
        }
        this.senha = criptografarSenhaSeNecessario(this.senha);
    }

    @PreUpdate
    public void preUpdate() {
        this.senha = criptografarSenhaSeNecessario(this.senha);
    }

    public static boolean ehSenhaCriptografada(String valor) {
        return valor != null && valor.startsWith(PREFIXO_HASH_PBKDF2);
    }

    public static String criptografarSenhaSeNecessario(String senhaTexto) {
        if (senhaTexto == null || senhaTexto.isBlank() || ehSenhaCriptografada(senhaTexto)) {
            return senhaTexto;
        }
        try {
            byte[] salt = new byte[16];
            RANDOM_SALT.nextBytes(salt);
            PBEKeySpec spec = new PBEKeySpec(senhaTexto.toCharArray(), salt, ITERACOES_PBKDF2, TAMANHO_CHAVE_BITS);
            SecretKeyFactory skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            byte[] hash = skf.generateSecret(spec).getEncoded();
            return PREFIXO_HASH_PBKDF2
                    + ITERACOES_PBKDF2
                    + "$"
                    + Base64.getEncoder().encodeToString(salt)
                    + "$"
                    + Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Erro ao criptografar senha do usuário.", e);
        }
    }

    public static boolean verificarSenha(String senhaInformada, String senhaArmazenada) {
        if (senhaInformada == null || senhaArmazenada == null) {
            return false;
        }
        if (!ehSenhaCriptografada(senhaArmazenada)) {
            return senhaArmazenada.equals(senhaInformada);
        }
        try {
            String semPrefixo = senhaArmazenada.substring(PREFIXO_HASH_PBKDF2.length());
            String[] partes = semPrefixo.split("\\$");
            if (partes.length != 3) {
                return false;
            }
            int iteracoes = Integer.parseInt(partes[0]);
            byte[] salt = Base64.getDecoder().decode(partes[1]);
            byte[] hashEsperado = Base64.getDecoder().decode(partes[2]);
            PBEKeySpec spec = new PBEKeySpec(senhaInformada.toCharArray(), salt, iteracoes, hashEsperado.length * 8);
            SecretKeyFactory skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            byte[] hashCalculado = skf.generateSecret(spec).getEncoded();
            return MessageDigest.isEqual(hashEsperado, hashCalculado);
        } catch (Exception e) {
            return false;
        }
    }

    public void atualizarSenha(AlterarSenhaDTO request) {
        if (!verificarSenha(request.senhaAtual(), this.senha)) {
            throw new IllegalArgumentException("A senha atual está incorreta.");
        }
        this.senha = criptografarSenhaSeNecessario(request.novaSenha());
    }

    public void atualizarSenha(String novaSenhaCriptografada) {
        this.senha = criptografarSenhaSeNecessario(novaSenhaCriptografada);
    }

    public void redefinirSenha(String token, String novaSenha) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("O token de redefinição é inválido.");
        }
        this.senha = criptografarSenhaSeNecessario(novaSenha);
    }

    public void atualizarDados(AtualizarUsuarioDTO dados) {
        this.nome = dados.nome();
        this.email = dados.email();
        this.telefone = dados.telefone();
        if (dados.fotoPerfil() != null) {
            this.fotoPerfil = dados.fotoPerfil().isBlank() ? null : dados.fotoPerfil();
        }
    }

    public Boolean isAdmin() {
        return this.nivelAcesso == NivelAcesso.ADMIN;
    }

    public void atualizarDadosAdmin(AtualizarUsuarioAdminDTO dto) {
        this.nome = dto.nome();
        this.telefone = dto.telefone();
        this.departamento = dto.departamento();
        this.nivelAcesso = dto.nivelAcesso();
        this.ativo = dto.ativo();
    }
}
