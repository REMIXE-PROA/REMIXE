package com.remixe.remixe.service;

import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.DadosQuiz;
import com.remixe.remixe.model.RecursoEducacional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Duration;
import java.util.*;

@Service
public class QuizDinamicoService {

    @Value("${shorts-generator.script-dir:C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator}")
    private String scriptDir;

    @Autowired
    private ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private volatile List<String> cachedGeminiKeys;
    private volatile String cachedGeminiModel;
    private volatile String cachedOpenAiKey;
    private volatile String cachedOpenAiModel;
    private volatile String cachedGroqKey;
    private volatile String cachedGroqModel;
    private final java.util.concurrent.atomic.AtomicInteger roundRobinCursor = new java.util.concurrent.atomic.AtomicInteger(0);

    private void carregarConfigGemini() {
        if (cachedGeminiKeys != null) {
            return;
        }
        String keysRaw = System.getenv("GEMINI_API_KEYS");
        String singleKey = System.getenv("GEMINI_API_KEY");
        String model = System.getenv("GEMINI_MODEL");
        String openAiKey = System.getenv("OPENAI_API_KEY");
        String openAiMod = System.getenv("OPENAI_MODEL");
        String groqKey = System.getenv("GROQ_API_KEY");
        String groqMod = System.getenv("GROQ_MODEL");

        File envFile = new File(scriptDir, ".env");
        if (envFile.exists()) {
            try {
                List<String> lines = Files.readAllLines(envFile.toPath(), StandardCharsets.UTF_8);
                for (String line : lines) {
                    String trimmed = line.trim();
                    if (trimmed.isEmpty() || trimmed.startsWith("#") || !trimmed.contains("=")) {
                        continue;
                    }
                    int idx = trimmed.indexOf('=');
                    String k = trimmed.substring(0, idx).trim();
                    String v = trimmed.substring(idx + 1).trim().replaceAll("^[\"']|[\"']$", "");
                    if ("GEMINI_API_KEYS".equals(k) && (keysRaw == null || keysRaw.isBlank())) {
                        keysRaw = v;
                    } else if ("GEMINI_API_KEY".equals(k) && (singleKey == null || singleKey.isBlank())) {
                        singleKey = v;
                    } else if ("GEMINI_MODEL".equals(k) && (model == null || model.isBlank())) {
                        model = v;
                    } else if ("OPENAI_API_KEY".equals(k) && (openAiKey == null || openAiKey.isBlank())) {
                        openAiKey = v;
                    } else if ("OPENAI_MODEL".equals(k) && (openAiMod == null || openAiMod.isBlank())) {
                        openAiMod = v;
                    } else if ("GROQ_API_KEY".equals(k) && (groqKey == null || groqKey.isBlank())) {
                        groqKey = v;
                    } else if ("GROQ_MODEL".equals(k) && (groqMod == null || groqMod.isBlank())) {
                        groqMod = v;
                    }
                }
            } catch (Exception ignored) {
            }
        }

        LinkedHashSet<String> keysSet = new LinkedHashSet<>();
        if (keysRaw != null && !keysRaw.isBlank()) {
            for (String parte : keysRaw.split("[,;]")) {
                String limpa = parte.trim();
                if (!limpa.isEmpty()) {
                    keysSet.add(limpa);
                }
            }
        }
        if (singleKey != null && !singleKey.isBlank()) {
            keysSet.add(singleKey.trim());
        }

        cachedGeminiKeys = List.copyOf(keysSet);
        cachedGeminiModel = (model != null && !model.isBlank()) ? model.trim() : "gemini-3.8-flash";
        cachedOpenAiKey = openAiKey != null ? openAiKey.trim() : "";
        cachedOpenAiModel = (openAiMod != null && !openAiMod.isBlank()) ? openAiMod.trim() : "gpt-4o-mini";
        cachedGroqKey = groqKey != null ? groqKey.trim() : "";
        cachedGroqModel = (groqMod != null && !groqMod.isBlank()) ? groqMod.trim() : "llama-3.3-70b-versatile";
    }

    private String formatarSegundosMinuto(Number segs) {
        if (segs == null || segs.doubleValue() < 0) return null;
        int total = (int) Math.floor(segs.doubleValue());
        int m = total / 60;
        int s = total % 60;
        return String.format("%02d:%02d", m, s);
    }

    private String obterTituloAula(RecursoEducacional rec, Curso curso) {
        if (rec != null && rec.getTitulo() != null && !rec.getTitulo().isBlank()) {
            return rec.getTitulo();
        }
        if (curso != null && curso.getTitulo() != null && !curso.getTitulo().isBlank()) {
            return curso.getTitulo();
        }
        return "Treinamento Corporativo REMIXE";
    }

    private String construirContextoAula(RecursoEducacional rec, Curso curso) {
        String tituloAula = obterTituloAula(rec, curso);
        StringBuilder contexto = new StringBuilder();
        if (curso != null && curso.getTitulo() != null) {
            contexto.append("Curso: ").append(curso.getTitulo()).append("\n");
        }
        if (rec != null && rec.getNomeModulo() != null && !rec.getNomeModulo().isBlank()) {
            contexto.append("Módulo: ").append(rec.getNomeModulo()).append("\n");
        }
        contexto.append("Título da Aula: ").append(tituloAula).append("\n");
        if (rec != null && rec.getTempoInicio() != null && rec.getTempoFim() != null && rec.getTempoFim() > rec.getTempoInicio()) {
            contexto.append("Trecho no Vídeo Original: ")
                    .append(formatarSegundosMinuto(rec.getTempoInicio()))
                    .append(" até ")
                    .append(formatarSegundosMinuto(rec.getTempoFim()))
                    .append("\n");
        }
        contexto.append("\n");

        if (rec != null) {
            if (rec.getResumoAula() != null && !rec.getResumoAula().isBlank()) {
                contexto.append("Resumo Didático da Aula:\n").append(rec.getResumoAula()).append("\n\n");
            }
            if (rec.getTopicosSlides() != null && !rec.getTopicosSlides().isBlank()) {
                contexto.append("Tópicos dos Slides da Aula:\n").append(rec.getTopicosSlides()).append("\n\n");
            }
            if (rec.getTranscricaoCompleta() != null && !rec.getTranscricaoCompleta().isBlank()) {
                String tr = rec.getTranscricaoCompleta().trim();
                contexto.append("Transcrição Completa Falada pelo Instrutor nesta Aula:\n")
                        .append(tr, 0, Math.min(tr.length(), 7000))
                        .append("\n\n");
            }
            if (rec.getConteudoTexto() != null && !rec.getConteudoTexto().isBlank()) {
                contexto.append("Gancho e Contexto da Aula:\n").append(rec.getConteudoTexto()).append("\n\n");
            }
        } else if (curso != null && curso.getDescricao() != null) {
            contexto.append("Descrição do Curso:\n").append(curso.getDescricao()).append("\n");
        }
        return contexto.toString();
    }

    public Map<String, String> gerarQuestaoDinamica(
            RecursoEducacional rec,
            Curso curso,
            List<String> evitar,
            int numeroSlot) {

        int slotAlvo = (numeroSlot >= 1 && numeroSlot <= 4) ? numeroSlot : (new Random().nextInt(4) + 1);
        List<String> perguntasEvitar = (evitar != null) ? evitar : List.of();
        String tituloAula = obterTituloAula(rec, curso);
        String contexto = construirContextoAula(rec, curso);

        // 1. Tenta gerar uma questão inédita com a IA Gemini baseada no conteúdo da aula
        QuestaoGerada iaQuestao = chamarGeminiParaQuestao(contexto, perguntasEvitar);
        if (iaQuestao != null) {
            return formatarResposta(
                    iaQuestao.comando(),
                    iaQuestao.alternativas(),
                    iaQuestao.indiceCorretoZeroBased(),
                    slotAlvo,
                    iaQuestao.explicacao(),
                    "ia"
            );
        }

        // 2. Contingência inteligente com variação por conteúdo se a API estiver momentaneamente indisponível
        return gerarQuestaoContingenciaVariada(rec, tituloAula, perguntasEvitar, slotAlvo);
    }

    /**
     * Responde dúvidas do aluno estritamente com base no conteúdo da aula atual.
     */
    public Map<String, String> responderDuvidaAula(
            RecursoEducacional rec,
            Curso curso,
            String pergunta,
            List<Map<String, String>> historico) {

        String tituloAula = obterTituloAula(rec, curso);
        String contexto = construirContextoAula(rec, curso);
        String perguntaLimpa = pergunta != null ? pergunta.trim() : "";

        if (perguntaLimpa.isBlank()) {
            return Map.of(
                    "resposta", "Digite sua dúvida sobre a aula \"" + tituloAula + "\" para que eu possa explicar com exemplos práticos.",
                    "origem", "validacao"
            );
        }

        StringBuilder blocoHistorico = new StringBuilder();
        if (historico != null && !historico.isEmpty()) {
            blocoHistorico.append("HISTÓRICO RECENTE DA CONVERSA:\n");
            int inicio = Math.max(0, historico.size() - 6);
            for (int i = inicio; i < historico.size(); i++) {
                Map<String, String> msg = historico.get(i);
                if (msg == null) continue;
                String autor = "user".equalsIgnoreCase(msg.get("papel")) ? "Aluno" : "Tutor";
                String texto = msg.get("texto");
                if (texto != null && !texto.isBlank()) {
                    blocoHistorico.append(autor).append(": ").append(texto.trim()).append("\n");
                }
            }
            blocoHistorico.append("\n");
        }

        String prompt = """
                Você é o Tutor de IA oficial da plataforma corporativa REMIXE, especialista pedagógico na aula abaixo.
                Responda à dúvida do aluno em português do Brasil com formatação Markdown limpa (use tópicos, negrito nos conceitos-chave e blocos de código quando o tema envolver programação), em no máximo 3 parágrafos ou lista objetiva.
                Baseie-se prioritariamente na Transcrição Completa, no Resumo Didático e nos Tópicos dos Slides da aula abaixo, citando exemplos ou explicações dadas pelo instrutor.
                Se a pergunta sair do tema da aula, responda brevemente e conecte de volta ao conceito central da aula.

                MATERIAL OFICIAL E TRANSCRIÇÃO DA AULA:
                %s

                %sNOVA DÚVIDA DO ALUNO:
                %s
                """.formatted(contexto, blocoHistorico.toString(), perguntaLimpa);

        String respostaIa = chamarGeminiTexto(prompt, 0.4, false, 850);
        if (respostaIa != null && !respostaIa.isBlank()) {
            return Map.of(
                    "resposta", respostaIa.trim(),
                    "origem", "ia"
            );
        }

        // Contingência inteligente sensível ao tipo de pergunta usando a transcrição, resumo e tópicos reais da aula
        List<String> pontos = extrairPontosDidaticos(rec);
        String pLower = perguntaLimpa.toLowerCase(Locale.ROOT);
        StringBuilder fallback = new StringBuilder();
        fallback.append("### Revisão Contextual: ").append(tituloAula).append("\n\n");

        if (pLower.contains("3 pontos") || pLower.contains("resum")) {
            fallback.append("Aqui estão os **pontos principais** abordados nesta aula:\n\n");
            if (!pontos.isEmpty()) {
                for (int i = 0; i < Math.min(3, pontos.size()); i++) {
                    fallback.append(i + 1).append(". ").append(pontos.get(i)).append("\n");
                }
            } else if (rec != null && rec.getResumoAula() != null && !rec.getResumoAula().isBlank()) {
                fallback.append(rec.getResumoAula().trim()).append("\n");
            }
        } else if (pLower.contains("exemplo") || pLower.contains("prático") || pLower.contains("dia a dia")) {
            fallback.append("**Aplicação prática segundo o material da aula:**\n\n");
            if (rec != null && rec.getTranscricaoCompleta() != null && !rec.getTranscricaoCompleta().isBlank()) {
                String tr = rec.getTranscricaoCompleta().trim();
                fallback.append(tr, 0, Math.min(tr.length(), 460)).append("...\n\n");
            }
            if (!pontos.isEmpty()) {
                fallback.append("- **Foco prático:** ").append(pontos.get(0)).append("\n");
            }
        } else {
            if (rec != null && rec.getResumoAula() != null && !rec.getResumoAula().isBlank()) {
                String resumo = rec.getResumoAula().trim();
                fallback.append(resumo, 0, Math.min(resumo.length(), 520)).append("\n\n");
            } else if (!pontos.isEmpty()) {
                for (int i = 0; i < Math.min(3, pontos.size()); i++) {
                    fallback.append("- ").append(pontos.get(i)).append("\n");
                }
            } else {
                fallback.append("Revise os tópicos principais apresentados no vídeo e nos slides desta aula e me diga qual parte deseja aprofundar.");
            }
        }
        return Map.of(
                "resposta", fallback.toString().trim(),
                "origem", "contingencia"
        );
    }

    private String chamarGeminiTexto(String prompt, double temperature, boolean jsonMode, int maxTokens) {
        carregarConfigGemini();

        if (cachedGeminiKeys != null && !cachedGeminiKeys.isEmpty()) {
            LinkedHashSet<String> modelosSet = new LinkedHashSet<>();
            if (cachedGeminiModel != null && !cachedGeminiModel.isBlank()) {
                modelosSet.add(cachedGeminiModel);
            }
            modelosSet.add("gemini-3.8-flash");
            modelosSet.add("gemini-4-hydrogen");
            modelosSet.add("gemini-flash-latest");

            Map<String, Object> genConfig = new HashMap<>();
            genConfig.put("temperature", temperature);
            genConfig.put("maxOutputTokens", maxTokens);
            if (jsonMode) {
                genConfig.put("responseMimeType", "application/json");
            }

            int totalKeys = cachedGeminiKeys.size();
            int startOffset = Math.floorMod(roundRobinCursor.getAndIncrement(), totalKeys);

            for (String model : modelosSet) {
                for (int k = 0; k < totalKeys; k++) {
                    String apiKey = cachedGeminiKeys.get((startOffset + k) % totalKeys);
                    for (int tentativa = 0; tentativa < 2; tentativa++) {
                        try {
                            Map<String, Object> bodyObj = Map.of(
                                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                                    "generationConfig", genConfig
                            );
                            String bodyJson = objectMapper.writeValueAsString(bodyObj);

                            HttpRequest req = HttpRequest.newBuilder()
                                    .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent"))
                                    .timeout(Duration.ofSeconds(18))
                                    .header("Content-Type", "application/json")
                                    .header("x-goog-api-key", apiKey)
                                    .POST(HttpRequest.BodyPublishers.ofString(bodyJson, StandardCharsets.UTF_8))
                                    .build();

                            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                            if (resp.statusCode() == 200) {
                                JsonNode root = objectMapper.readTree(resp.body());
                                String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
                                if (!text.isBlank()) {
                                    return text;
                                }
                            } else if (resp.statusCode() == 404 || resp.statusCode() == 400 || resp.statusCode() == 403 || resp.statusCode() == 429) {
                                break;
                            } else if (resp.statusCode() == 503) {
                                Thread.sleep(800L);
                            }
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        }

        // Failover automático para OpenAI ou Groq caso configurados
        if (cachedOpenAiKey != null && !cachedOpenAiKey.isBlank()) {
            String resOpenAi = chamarChatCompletionsCompativel(
                    "https://api.openai.com/v1/chat/completions",
                    cachedOpenAiKey,
                    cachedOpenAiModel,
                    prompt,
                    temperature,
                    jsonMode,
                    maxTokens
            );
            if (resOpenAi != null && !resOpenAi.isBlank()) return resOpenAi;
        }

        if (cachedGroqKey != null && !cachedGroqKey.isBlank()) {
            String resGroq = chamarChatCompletionsCompativel(
                    "https://api.groq.com/openai/v1/chat/completions",
                    cachedGroqKey,
                    cachedGroqModel,
                    prompt,
                    temperature,
                    jsonMode,
                    maxTokens
            );
            if (resGroq != null && !resGroq.isBlank()) return resGroq;
        }

        return null;
    }

    private String chamarChatCompletionsCompativel(
            String endpoint,
            String apiKey,
            String model,
            String prompt,
            double temperature,
            boolean jsonMode,
            int maxTokens) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("model", model);
            body.put("temperature", temperature);
            body.put("max_tokens", maxTokens);
            body.put("messages", List.of(Map.of("role", "user", "content", prompt)));
            if (jsonMode) {
                body.put("response_format", Map.of("type", "json_object"));
            }
            String json = objectMapper.writeValueAsString(body);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(18))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(resp.body());
                String txt = root.path("choices").path(0).path("message").path("content").asText("");
                if (!txt.isBlank()) return txt;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private QuestaoGerada chamarGeminiParaQuestao(String conteudoAula, List<String> evitar) {
        String[] focos = {
                "Compreensão conceitual profunda e funcionamento técnico do tema central.",
                "Aplicação prática, cenário de uso real ou análise de exemplo descrito na aula.",
                "Identificação de erro comum, consequência lógica ou regra crítica explicada na aula.",
                "Relação de causa e efeito ou papel específico de um elemento ensinado na aula.",
                "Comparação técnica ou síntese de boas práticas abordadas no material."
        };
        String focoEscolhido = focos[evitar.size() % focos.length];

        StringBuilder blocoEvitar = new StringBuilder();
        if (!evitar.isEmpty()) {
            blocoEvitar.append("\nPERGUNTAS JÁ REALIZADAS ANTERIORMENTE (É TERMINANTEMENTE PROIBIDO REPETIR OU PARAFRASEAR ESTAS PERGUNTAS):\n");
            for (int i = Math.max(0, evitar.size() - 8); i < evitar.size(); i++) {
                String p = evitar.get(i);
                if (p != null && !p.isBlank()) {
                    blocoEvitar.append("- ").append(p.trim()).append("\n");
                }
            }
        }

        String prompt = """
                Você é um instrutor técnico da plataforma REMIXE.
                Crie UMA questão INÉDITA de múltipla escolha em português do Brasil com base ESTRITA no conteúdo da aula abaixo.

                Foco técnico obrigatório desta questão: %s
                %s
                REGRAS OBRIGATÓRIAS:
                1. MANTENHA O NÍVEL TÉCNICO DESAFIADOR: avalie raciocínio lógico, aplicação prática, causa e efeito ou análise de cenário real do conteúdo. PROIBIDO criar alternativas bobas ou óbvias de eliminar no chute.
                2. USE LINGUAGEM SIMPLES E DIRETA: escreva como quem conversa no dia a dia de trabalho. PROIBIDO usar palavras difíceis, termos formais/rebuscados (ex.: "outrossim", "prescindir", "ambiguidade", "nomenclatura", "mitigar", "inerente", "subjacente") ou pegadinhas de interpretação de texto. O objetivo é testar o conhecimento técnico da aula, não o conhecimento de gramática.
                3. Todas as 4 alternativas devem ter tamanho parecido e parecer plausíveis tecnicamente, havendo apenas UMA 100%% correta segundo a aula.
                4. A pergunta DEVE abordar um conceito ou exemplo diferente das perguntas já feitas anteriormente.
                5. Retorne ESTRITAMENTE um JSON válido com estas chaves exatas:
                   - "comando": Pergunta clara, curta e direta sobre a aula
                   - "alternativa1": Primeira alternativa
                   - "alternativa2": Segunda alternativa
                   - "alternativa3": Terceira alternativa
                   - "alternativa4": Quarta alternativa
                   - "respostaCorreta": Inteiro de 1 a 4 indicando a alternativa correta
                   - "explicacao": 1 frase simples e direta explicando por que a resposta certa funciona segundo a aula.

                CONTEÚDO DA AULA:
                %s
                """.formatted(focoEscolhido, blocoEvitar.toString(), conteudoAula);

        String text = chamarGeminiTexto(prompt, 0.75, true, 1024);
        QuestaoGerada parsed = parseQuestaoJson(text);
        if (parsed != null && !estaNaListaEvitar(parsed.comando(), evitar)) {
            return parsed;
        }
        return null;
    }

    private QuestaoGerada parseQuestaoJson(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return null;
        }
        try {
            String clean = rawText.trim()
                    .replaceAll("^```(?:json)?\\s*", "")
                    .replaceAll("\\s*```$", "")
                    .trim();
            int ini = clean.indexOf('{');
            int fim = clean.lastIndexOf('}');
            if (ini >= 0 && fim > ini) {
                clean = clean.substring(ini, fim + 1);
            }
            JsonNode node = objectMapper.readTree(clean);
            String comando = node.path("comando").asText(node.path("enunciado").asText("")).trim();
            String a1 = node.path("alternativa1").asText(node.path("alternativaA").asText("")).trim();
            String a2 = node.path("alternativa2").asText(node.path("alternativaB").asText("")).trim();
            String a3 = node.path("alternativa3").asText(node.path("alternativaC").asText("")).trim();
            String a4 = node.path("alternativa4").asText(node.path("alternativaD").asText("")).trim();
            int resp = node.path("respostaCorreta").asInt(1);
            String explicacao = node.path("explicacao").asText("").trim();

            if (comando.isBlank() || a1.isBlank() || a2.isBlank() || a3.isBlank() || a4.isBlank()) {
                return null;
            }
            int idxCorreto = (resp >= 1 && resp <= 4) ? resp - 1 : 0;
            return new QuestaoGerada(comando, List.of(a1, a2, a3, a4), idxCorreto, explicacao);
        } catch (Exception e) {
            return null;
        }
    }

    private boolean estaNaListaEvitar(String pergunta, List<String> evitar) {
        if (pergunta == null || evitar == null || evitar.isEmpty()) {
            return false;
        }
        String norm = normalizarComparacao(pergunta);
        for (String item : evitar) {
            if (normalizarComparacao(item).equals(norm)) {
                return true;
            }
        }
        return false;
    }

    private String normalizarComparacao(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private Map<String, String> gerarQuestaoContingenciaVariada(
            RecursoEducacional rec,
            String tituloAula,
            List<String> evitar,
            int slotAlvo) {

        List<QuestaoGerada> banco = new ArrayList<>();

        if (rec != null && rec.getQuiz() != null && rec.getQuiz().getEnunciado() != null
                && !rec.getQuiz().getEnunciado().isBlank()) {
            DadosQuiz q = rec.getQuiz();
            int idx = (q.getRespostaCorreta() != null && q.getRespostaCorreta() >= 1 && q.getRespostaCorreta() <= 4)
                    ? q.getRespostaCorreta() - 1
                    : 0;
            banco.add(new QuestaoGerada(
                    q.getEnunciado(),
                    List.of(
                            naoVazio(q.getAlternativaA(), "Alternativa A"),
                            naoVazio(q.getAlternativaB(), "Alternativa B"),
                            naoVazio(q.getAlternativaC(), "Alternativa C"),
                            naoVazio(q.getAlternativaD(), "Alternativa D")
                    ),
                    idx,
                    "Conceito verificado diretamente na aula \"" + tituloAula + "\"."
            ));
        }

        // Extrai conceitos reais dos tópicos e resumo da aula para gerar variações reais
        List<String> pontosExtraidos = extrairPontosDidaticos(rec);
        for (int i = 0; i < pontosExtraidos.size() && banco.size() < 5; i++) {
            String ponto = pontosExtraidos.get(i);
            banco.add(new QuestaoGerada(
                    "Sobre o que foi ensinado na aula \"" + tituloAula + "\", qual opção está certa?",
                    List.of(
                            ponto,
                            "Não precisa planejar a ordem dos passos antes, porque o sistema arruma tudo sozinho se estiver confuso.",
                            "O melhor caminho é copiar e colar o mesmo código em vários lugares para evitar criar funções ou blocos reutilizáveis.",
                            "O assunto desta aula serve apenas para peças físicas do computador e não muda nada no funcionamento do sistema."
                    ),
                    0,
                    "Como vimos na aula: " + ponto
            ));
        }

        banco.add(new QuestaoGerada(
                "Na prática, por que o conteúdo de \"" + tituloAula + "\" ajuda tanto na hora de resolver um problema?",
                List.of(
                        "Porque organiza o passo a passo da solução, deixando o código ou processo mais claro, fácil de manter e sem falhas.",
                        "Porque permite pular a parte de pensar nas entradas, no processamento e no resultado final do sistema.",
                        "Porque evita ter que validar dados e regras antes de rodar o programa.",
                        "Porque trava tudo em um único formato fixo que não pode ser mudado depois."
                ),
                0,
                "Organizar a lógica passo a passo é o que evita erros e facilita mudanças futuras."
        ));

        banco.add(new QuestaoGerada(
                "Qual erro bem comum você deve evitar ao usar o que aprendeu em \"" + tituloAula + "\" no dia a dia?",
                List.of(
                        "Decorar comandos e sair escrevendo sem entender a ordem lógica e as regras por trás de cada passo.",
                        "Quebrar um problema grande em partes menores e organizar a sequência antes de programar.",
                        "Dar nomes fáceis de entender e conferir o resultado esperado em cada etapa.",
                        "Testar a solução com casos simples para ter certeza de que tudo funciona."
                ),
                0,
                "Entender o porquê e a ordem de cada passo evita erros difíceis de encontrar depois."
        ));

        QuestaoGerada escolhida = banco.get(0);
        for (QuestaoGerada q : banco) {
            if (!estaNaListaEvitar(q.comando(), evitar)) {
                escolhida = q;
                break;
            }
        }

        return formatarResposta(
                escolhida.comando(),
                escolhida.alternativas(),
                escolhida.indiceCorretoZeroBased(),
                slotAlvo,
                escolhida.explicacao(),
                "contingencia"
        );
    }

    private List<String> extrairPontosDidaticos(RecursoEducacional rec) {
        List<String> pontos = new ArrayList<>();
        if (rec == null) {
            return pontos;
        }
        String fonte = (rec.getTopicosSlides() != null ? rec.getTopicosSlides() : "") + "\n"
                + (rec.getResumoAula() != null ? rec.getResumoAula() : "");
        for (String linha : fonte.split("\\r?\\n")) {
            String limpa = linha.replaceAll("^[\\s•\\-*\\d.]+", "").trim();
            if (limpa.length() >= 35 && limpa.length() <= 210 && !limpa.toLowerCase(Locale.ROOT).startsWith("tópicos principais")) {
                pontos.add(limpa);
            }
        }
        return pontos;
    }

    private String naoVazio(String v, String padrao) {
        return (v != null && !v.isBlank()) ? v : padrao;
    }

    private Map<String, String> formatarResposta(
            String comando,
            List<String> todasAlternativas,
            int indiceCorretoOriginal,
            int slotAlvo,
            String explicacao,
            String origem) {

        int idxCerta = (indiceCorretoOriginal >= 0 && indiceCorretoOriginal < todasAlternativas.size())
                ? indiceCorretoOriginal
                : 0;
        String textoCorreto = todasAlternativas.get(idxCerta);

        List<String> erradas = new ArrayList<>();
        for (int i = 0; i < todasAlternativas.size(); i++) {
            if (i != idxCerta) {
                erradas.add(todasAlternativas.get(i));
            }
        }
        Collections.shuffle(erradas);

        Map<String, String> resposta = new HashMap<>();
        resposta.put("comando", comando);
        int idxErrada = 0;
        for (int slot = 1; slot <= 4; slot++) {
            if (slot == slotAlvo) {
                resposta.put("alternativa" + slot, textoCorreto);
            } else {
                resposta.put("alternativa" + slot, idxErrada < erradas.size() ? erradas.get(idxErrada++) : "Alternativa incorreta");
            }
        }
        resposta.put("respostaCorreta", String.valueOf(slotAlvo));
        resposta.put("explicacao", explicacao != null ? explicacao : "");
        resposta.put("origem", origem);
        return resposta;
    }

    private record QuestaoGerada(
            String comando,
            List<String> alternativas,
            int indiceCorretoZeroBased,
            String explicacao
    ) {
    }
}
