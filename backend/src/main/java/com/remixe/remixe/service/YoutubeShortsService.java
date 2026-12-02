package com.remixe.remixe.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.remixe.remixe.dto.curso.GerarShortsYoutubeDTO;
import com.remixe.remixe.dto.curso.PublicarCursoVideoDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.DadosQuiz;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.TipoRecurso;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.RecursoEducacionalRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;

@Service
public class YoutubeShortsService {

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RecursoEducacionalRepository recursoEducacionalRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProgressoCriacaoCursoService progressoService;

    @Value("${shorts-generator.python-path:C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator/venv/Scripts/python.exe}")
    private String pythonPath;

    @Value("${shorts-generator.node-bin:C:/Program Files/nodejs/node.exe}")
    private String nodeBin;

    @Value("${shorts-generator.script-dir:C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator}")
    private String scriptDir;

    @Value("${shorts-generator.output-dir:C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator/output}")
    private String outputDir;

    @Value("${shorts-generator.node-dir:C:/Users/Rafael/Desktop/projetos/Demoday/REMIXE/backend}")
    private String nodeDir;

    @Value("${app.backend-url:http://localhost:8080}")
    private String backendBaseUrl;

    private String resolverExecutavelNode() {
        if (nodeBin != null && !nodeBin.isBlank() && new File(nodeBin).exists()) {
            return nodeBin;
        }
        return "node";
    }

    private String resolverExecutavelPython() {
        if (pythonPath != null && !pythonPath.isBlank() && new File(pythonPath).exists()) {
            return pythonPath;
        }
        return "python3";
    }

    @Transactional
    public Curso publicarCursoPorVideo(PublicarCursoVideoDTO dto) {
        return publicarCursoPorVideo(dto, null, null, null);
    }

    @Transactional
    public Curso publicarCursoPorVideo(PublicarCursoVideoDTO dto, String jobId) {
        return publicarCursoPorVideo(dto, jobId, null, null);
    }

    @Transactional
    public Curso publicarCursoPorVideo(
            PublicarCursoVideoDTO dto,
            String jobId,
            String tituloOverride,
            String descricaoOverride) {
        try {
            Usuario autor = null;
            if (dto.autorId() != null) {
                autor = usuarioRepository.findById(dto.autorId()).orElse(null);
            }
            if (autor == null) {
                List<Usuario> todos = usuarioRepository.findAll();
                if (todos.isEmpty()) {
                    throw new IllegalArgumentException("Nenhum autor/usuário cadastrado no banco.");
                }
                autor = todos.get(0);
            }

            Empresa empresa = autor.getEmpresa();
            if (empresa == null) {
                throw new IllegalArgumentException("O autor não possui uma empresa associada.");
            }

            progressoService.iniciar(
                    jobId,
                    "VIDEO",
                    dto.numClips() != null && dto.numClips() > 0 ? dto.numClips() : null,
                    "Preparando análise inteligente do vídeo..."
            );

            File resultJsonFile = processarVideoOuLerJson(dto.youtubeUrl(), "pt", dto.numClips(), jobId);
            JsonNode rootNode = lerJson(resultJsonFile);

            String videoTitle = rootNode.path("source_video_title").asText("Curso Gerado por IA");
            String sourceVideoUrl = rootNode.path("source_video_url").asText("");
            double durationSeconds = rootNode.path("transcript").path("duration").asDouble(300.0);
            int cargaHorariaHoras = Math.max(1, (int) Math.ceil(durationSeconds / 3600.0));

            JsonNode shortsNode = rootNode.path("shorts");
            int totalAulas = shortsNode.isArray() ? shortsNode.size() : 0;

            progressoService.atualizar(
                    jobId,
                    66,
                    "GERANDO_MATERIAIS",
                    String.format(
                            "Estrutura definida: %d %s identificados. Gerando slides, resumos e áudios...",
                            totalAulas,
                            totalAulas == 1 ? "módulo/aula" : "módulos/aulas"
                    ),
                    totalAulas > 0 ? totalAulas : null,
                    0,
                    videoTitle
            );

            String primeiroGancho = "";
            String primeiraRazao = "";
            List<String> primeirosTitulos = new ArrayList<>();
            StringBuilder descricaoCompleta = new StringBuilder();
            descricaoCompleta.append("Conteúdo e objetivos do curso:\n\n");

            if (shortsNode.isArray()) {
                int idx = 1;
                for (JsonNode s : shortsNode) {
                    String t = s.path("title").asText("Aula " + idx);
                    String h = s.path("hook_sentence").asText("");
                    String r = s.path("virality_reason").asText("");
                    if (primeirosTitulos.size() < 3 && !t.isBlank()) {
                        primeirosTitulos.add(t.trim());
                    }
                    if (idx == 1) {
                        if (!h.isBlank()) primeiroGancho = h.trim();
                        if (!r.isBlank()) primeiraRazao = r.trim();
                    }
                    descricaoCompleta.append(idx).append(". ").append(t);
                    if (!r.isBlank()) {
                        descricaoCompleta.append(" — ").append(r);
                    } else if (!h.isBlank()) {
                        descricaoCompleta.append(" — ").append(h);
                    }
                    descricaoCompleta.append("\n");
                    idx++;
                }
            }

            boolean ganchoFalaPrimeiraPessoa = primeiroGancho.toLowerCase(Locale.ROOT)
                    .matches(".*\\b(a gente vai|vamos discutir|neste v[ií]deo|fala galera|eu vou te|hoje vamos)\\b.*");
            String subDescricaoGerada;
            if (!primeiraRazao.isBlank() && (ganchoFalaPrimeiraPessoa || primeiroGancho.isBlank())) {
                subDescricaoGerada = primeiraRazao;
            } else if (!primeiroGancho.isBlank() && !ganchoFalaPrimeiraPessoa) {
                subDescricaoGerada = primeiroGancho;
            } else if (!primeirosTitulos.isEmpty()) {
                subDescricaoGerada = "Trilha prática cobrindo " + String.join(", ", primeirosTitulos)
                        + " (" + totalAulas + " aulas).";
            } else {
                subDescricaoGerada = "Trilha prática com " + totalAulas + " aulas geradas automaticamente por Inteligência Artificial.";
            }

            String tituloCursoFinal = (tituloOverride != null && !tituloOverride.isBlank())
                    ? tituloOverride.trim()
                    : videoTitle;
            String descricaoCursoFinal = (descricaoOverride != null && !descricaoOverride.isBlank())
                    ? descricaoOverride.trim()
                    : descricaoCompleta.toString().trim();

            // 1. Cria e salva o Curso com os metadados gerados pela IA e capa real extraída do vídeo
            Curso curso = new Curso();
            curso.setTitulo(tituloCursoFinal);
            curso.setSubDescricao(subDescricaoGerada);
            curso.setDescricao(descricaoCursoFinal);
            curso.setCargaHoraria(cargaHorariaHoras);
            curso.setEmpresa(empresa);
            curso.setAutor(autor);
            if (dto.visibilidade() != null && !dto.visibilidade().isEmpty()) {
                curso.setVisibilidade(dto.visibilidade());
            }
            String capaExtraida = gerarCapaPadraoDoVideo(
                    dto.youtubeUrl(),
                    sourceVideoUrl,
                    durationSeconds,
                    tituloCursoFinal,
                    subDescricaoGerada,
                    totalAulas
            );
            if (capaExtraida != null && !capaExtraida.isBlank()) {
                curso.setImagemCapa(capaExtraida);
            }
            // Aguarda aprovação e publicação explícita do admin no Passo 3
            curso.setAtivo(false);

            Curso cursoSalvo = cursoRepository.save(curso);

            // 2. Gera os materiais individuais (PDF Resumo, PDF Transcrição, Slides PPTX, Áudio MP3 e Quiz) para CADA Short
            JsonNode pacoteMateriais = executarNodeGeradorMateriais(resultJsonFile, jobId, totalAulas, cursoSalvo.getTitulo());
            Map<Integer, JsonNode> materiaisPorIndice = new HashMap<>();
            if (pacoteMateriais != null && pacoteMateriais.path("shorts").isArray()) {
                for (JsonNode itemMat : pacoteMateriais.path("shorts")) {
                    int idx = itemMat.path("index").asInt(0);
                    if (idx > 0) {
                        materiaisPorIndice.put(idx, itemMat);
                    }
                }
            }

            // 3. Cria cada RecursoEducacional (Short) já com seus próprios materiais e vídeo original do momento
            List<RecursoEducacional> recursos = new ArrayList<>();
            int ordem = 1;

            if (shortsNode.isArray()) {
                int idxShort = 1;
                for (JsonNode shortNode : shortsNode) {
                    String title = shortNode.path("title").asText("Aula " + ordem);
                    String clipUrl = shortNode.path("clip_url").asText("");
                    String hook = shortNode.path("hook_sentence").asText("");
                    String viralityReason = shortNode.path("virality_reason").asText("");
                    double startTime = shortNode.path("start_time").asDouble(0.0);
                    double endTime = shortNode.path("end_time").asDouble(0.0);

                    if (clipUrl.isBlank()) {
                        idxShort++;
                        continue;
                    }

                    RecursoEducacional shortRecurso = new RecursoEducacional();
                    shortRecurso.setTitulo(title);
                    shortRecurso.setNomeModulo("Aulas do Curso");
                    shortRecurso.setTipo(TipoRecurso.SHORTS);
                    shortRecurso.setUrlArquivo(clipUrl);
                    shortRecurso.setUrlVideoOriginal(sourceVideoUrl);
                    shortRecurso.setTempoInicio(startTime);
                    shortRecurso.setTempoFim(endTime);

                    StringBuilder textoApoio = new StringBuilder();
                    if (!hook.isBlank()) {
                        textoApoio.append("Gancho: ").append(hook);
                    }
                    if (!viralityReason.isBlank()) {
                        if (textoApoio.length() > 0) {
                            textoApoio.append("\n\n");
                        }
                        textoApoio.append("Contexto: ").append(viralityReason);
                    }
                    shortRecurso.setConteudoTexto(textoApoio.toString());

                    // Aplica materiais exclusivos deste Short gerados pelo Node
                    JsonNode matShort = materiaisPorIndice.get(idxShort);
                    if (matShort != null) {
                        aplicarMateriaisNoRecurso(shortRecurso, matShort);
                    } else {
                        preencherMetadadosDoJsonIrmao(shortRecurso);
                    }

                    shortRecurso.setOrdem(ordem++);
                    shortRecurso.setCurso(cursoSalvo);
                    shortRecurso.validarConteudo();

                    recursos.add(shortRecurso);
                    idxShort++;
                }
            }

            if (recursos.isEmpty()) {
                throw new RuntimeException("Nenhum corte ou aula foi gerado a partir do vídeo informado.");
            }

            progressoService.atualizar(
                    jobId,
                    96,
                    "SALVANDO",
                    String.format(
                            "Salvando curso e %d %s no banco de dados...",
                            recursos.size(),
                            recursos.size() == 1 ? "módulo/aula" : "módulos/aulas"
                    ),
                    recursos.size(),
                    recursos.size(),
                    videoTitle
            );

            List<RecursoEducacional> recursosSalvos = recursoEducacionalRepository.saveAll(recursos);
            cursoSalvo.setRecursos(recursosSalvos);

            String mensagemFinal = String.format(
                    "Processamento concluído! \"%s\" estruturado com %d %s. Avance para revisar os módulos e publicar.",
                    cursoSalvo.getTitulo(),
                    recursosSalvos.size(),
                    recursosSalvos.size() == 1 ? "módulo/aula" : "módulos/aulas"
            );
            concluirProgressoAposCommit(jobId, recursosSalvos.size(), cursoSalvo.getTitulo(), mensagemFinal, cursoSalvo.getId());

            return cursoSalvo;
        } catch (RuntimeException e) {
            progressoService.falhar(jobId, e.getMessage());
            throw e;
        }
    }

    private void concluirProgressoAposCommit(
            String jobId,
            int totalAulas,
            String tituloCurso,
            String mensagem,
            Long cursoId
    ) {
        if (jobId == null || jobId.isBlank()) return;
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    progressoService.concluir(jobId, totalAulas, tituloCurso, mensagem, cursoId);
                }
            });
        } else {
            progressoService.concluir(jobId, totalAulas, tituloCurso, mensagem, cursoId);
        }
    }

    public void aplicarMateriaisNoRecurso(RecursoEducacional rec, JsonNode matShort) {
        if (matShort == null || matShort.isMissingNode()) return;

        String urlOrig = matShort.path("urlVideoOriginal").asText("");
        if (!urlOrig.isBlank()) {
            rec.setUrlVideoOriginal(urlOrig);
        }
        double tIni = matShort.path("tempoInicio").asDouble(0.0);
        double tFim = matShort.path("tempoFim").asDouble(0.0);
        if (tFim > 0) {
            rec.setTempoInicio(tIni);
            rec.setTempoFim(tFim);
        }

        String transcricao = matShort.path("transcricao").asText("");
        if (!transcricao.isBlank()) {
            rec.setTranscricaoCompleta(transcricao);
        }

        String resumo = matShort.path("resumo").asText("");
        if (!resumo.isBlank()) {
            rec.setResumoAula(resumo);
        }

        String topicosSlides = matShort.path("topicosSlides").asText("");
        if (!topicosSlides.isBlank()) {
            rec.setTopicosSlides(topicosSlides);
        }

        String pdfTranscricao = matShort.path("pdfTranscricao").asText("");
        if (!pdfTranscricao.isBlank() && new File(pdfTranscricao).exists()) {
            rec.setUrlPdfTranscricao(pdfTranscricao);
        }

        String pdfResumo = matShort.path("pdfResumo").asText("");
        if (!pdfResumo.isBlank() && new File(pdfResumo).exists()) {
            rec.setUrlPdfResumo(pdfResumo);
        }

        String slides = matShort.path("slides").asText("");
        if (!slides.isBlank() && new File(slides).exists()) {
            rec.setUrlSlides(slides);
        }

        String audioResumo = matShort.path("audioResumo").asText("");
        if (!audioResumo.isBlank() && new File(audioResumo).exists()) {
            rec.setUrlAudioResumo(audioResumo);
        }

        JsonNode quizNode = matShort.path("quiz");
        if (quizNode != null && !quizNode.isMissingNode() && !quizNode.path("enunciado").asText("").isBlank()) {
            DadosQuiz dadosQuiz = new DadosQuiz(
                    quizNode.path("enunciado").asText(),
                    quizNode.path("alternativaA").asText("Opção A"),
                    quizNode.path("alternativaB").asText("Opção B"),
                    quizNode.path("alternativaC").asText("Opção C"),
                    quizNode.path("alternativaD").asText("Opção D"),
                    quizNode.path("respostaCorreta").asInt(1)
            );
            rec.setQuiz(dadosQuiz);
        }
    }

    private void preencherMetadadosDoJsonIrmao(RecursoEducacional rec) {
        if (rec.getUrlArquivo() == null || !rec.getUrlArquivo().toLowerCase().endsWith(".mp4")) return;
        File jsonIrmao = new File(rec.getUrlArquivo().replaceAll("(?i)\\.mp4$", ".json"));
        if (!jsonIrmao.exists()) return;
        try {
            JsonNode node = objectMapper.readTree(jsonIrmao);
            String srcVideo = node.path("source_video_path").asText("");
            if (!srcVideo.isBlank()) {
                rec.setUrlVideoOriginal(srcVideo);
            }
            rec.setTempoInicio(node.path("start_time").asDouble(0.0));
            rec.setTempoFim(node.path("end_time").asDouble(0.0));
            String fullText = node.path("full_text").asText("");
            if (!fullText.isBlank() && (rec.getTranscricaoCompleta() == null || rec.getTranscricaoCompleta().isBlank())) {
                rec.setTranscricaoCompleta(fullText);
            }
        } catch (Exception ignored) {
        }
    }

    public JsonNode executarNodeGeradorMateriais(File arquivoEntradaOuJson) {
        return executarNodeGeradorMateriais(arquivoEntradaOuJson, null, 0, null);
    }

    public JsonNode executarNodeGeradorMateriais(
            File arquivoEntradaOuJson,
            String jobId,
            int totalModulosEstimado,
            String tituloCurso) {
        try {
            File outDir = new File(outputDir);
            if (!outDir.exists()) {
                outDir.mkdirs();
            }

            File saidaMateriaisJson = new File(outDir, "materiais_" + System.currentTimeMillis() + ".json");
            File scriptGerador = new File(nodeDir, "gerar_materiais.js");

            if (!scriptGerador.exists()) {
                return null;
            }

            List<String> cmd = List.of(
                    resolverExecutavelNode(),
                    scriptGerador.getAbsolutePath(),
                    arquivoEntradaOuJson.getAbsolutePath(),
                    saidaMateriaisJson.getAbsolutePath()
            );

            ProcessBuilder pb = new ProcessBuilder(cmd);
            File dirNode = (nodeDir != null && new File(nodeDir).exists()) ? new File(nodeDir) : new File(".");
            pb.directory(dirNode);
            pb.environment().put("SHORTS_SCRIPT_DIR", scriptDir);
            pb.environment().put("PYTHON_BIN", resolverExecutavelPython());
            pb.redirectErrorStream(true);

            Process proc = pb.start();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(proc.getInputStream(), StandardCharsets.UTF_8))) {
                String linha;
                while ((linha = r.readLine()) != null) {
                    atualizarProgressoLinhaNode(jobId, linha, totalModulosEstimado, tituloCurso);
                }
            }

            boolean ok = proc.waitFor(25, TimeUnit.MINUTES);
            if (!ok || !saidaMateriaisJson.exists()) {
                return null;
            }

            return objectMapper.readTree(saidaMateriaisJson);
        } catch (Exception e) {
            System.err.println("Aviso ao executar gerar_materiais.js: " + e.getMessage());
            return null;
        }
    }

    /**
     * Para uploads de PDF ou PPTX avulso, anexa os materiais gerados diretamente no recurso principal.
     */
    @Transactional
    public List<RecursoEducacional> anexarMateriaisNoRecursoPrincipal(File arquivoEntrada, RecursoEducacional recursoPrincipal, Curso curso) {
        return anexarMateriaisNoRecursoPrincipal(arquivoEntrada, recursoPrincipal, curso, null);
    }

    @Transactional
    public List<RecursoEducacional> anexarMateriaisNoRecursoPrincipal(File arquivoEntrada, RecursoEducacional recursoPrincipal, Curso curso, String jobId) {
        List<RecursoEducacional> recursosGerados = new ArrayList<>();
        recursosGerados.add(recursoPrincipal);

        JsonNode mat = executarNodeGeradorMateriais(arquivoEntrada, jobId, 1, curso != null ? curso.getTitulo() : null);
        if (mat == null) return recursosGerados;

        JsonNode shortsArr = mat.path("shorts");
        if (shortsArr.isArray() && shortsArr.size() > 0) {
            JsonNode primeiroShort = shortsArr.get(0);
            String tituloPrimeiro = primeiroShort.path("titulo").asText("").trim();
            if (!tituloPrimeiro.isEmpty() && shortsArr.size() > 1) {
                recursoPrincipal.setTitulo(tituloPrimeiro);
            }
            aplicarMateriaisNoRecurso(recursoPrincipal, primeiroShort);

            for (int i = 1; i < shortsArr.size(); i++) {
                JsonNode modNode = shortsArr.get(i);
                RecursoEducacional extra = new RecursoEducacional();
                String tituloMod = modNode.path("titulo").asText("").trim();
                extra.setTitulo(!tituloMod.isEmpty() ? tituloMod : (curso.getTitulo() + " — Módulo " + (i + 1)));
                extra.setNomeModulo(recursoPrincipal.getNomeModulo() != null ? recursoPrincipal.getNomeModulo() : "Aulas do Curso");
                extra.setTipo(recursoPrincipal.getTipo() != null ? recursoPrincipal.getTipo() : TipoRecurso.DOCUMENTO);
                extra.setUrlArquivo(recursoPrincipal.getUrlArquivo());
                extra.setOrdem(i + 1);
                extra.setCurso(curso);
                aplicarMateriaisNoRecurso(extra, modNode);
                recursosGerados.add(extra);
            }
        } else {
            aplicarMateriaisNoRecurso(recursoPrincipal, mat);
        }

        if (recursoPrincipal.getResumoAula() != null && !recursoPrincipal.getResumoAula().isBlank()) {
            curso.setDescricao(recursoPrincipal.getResumoAula());
            cursoRepository.save(curso);
        }
        return recursosGerados;
    }

    /**
     * Atualiza um curso existente (ou todos) para que cada Short tenha seu próprio PDF, Quiz, PPTX, Áudio e Vídeo Original.
     */
    @Transactional
    public Map<String, Object> sincronizarMateriaisPorShortDeCurso(Long cursoId) {
        List<Curso> cursos = (cursoId != null)
                ? cursoRepository.findById(cursoId).map(List::of).orElse(List.of())
                : cursoRepository.findAll();

        int shortsAtualizados = 0;
        int recursosGlobaisRemovidos = 0;

        for (Curso curso : cursos) {
            List<RecursoEducacional> todosRecursos = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(curso.getId());
            List<RecursoEducacional> shortsDoCurso = new ArrayList<>();

            for (RecursoEducacional r : todosRecursos) {
                if (r.getTipo() == TipoRecurso.SHORTS) {
                    shortsDoCurso.add(r);
                }
            }

            if (shortsDoCurso.isEmpty()) {
                continue;
            }

            // Verifica se algum short precisa de geração de materiais próprios
            boolean precisaGerar = false;
            File pastaAudiosPadrao = new File(outputDir, "audios");
            for (RecursoEducacional s : shortsDoCurso) {
                preencherMetadadosDoJsonIrmao(s);
                if ((s.getUrlAudioResumo() == null || s.getUrlAudioResumo().isBlank())
                        && s.getUrlPdfResumo() != null
                        && s.getUrlPdfResumo().contains("resumo-")) {
                    String nomePdf = new File(s.getUrlPdfResumo()).getName();
                    String nomeMp3 = nomePdf.replaceFirst("^resumo-", "audio-").replaceFirst("(?i)\\.pdf$", ".mp3");
                    File candidatoAudio = new File(pastaAudiosPadrao, nomeMp3);
                    if (candidatoAudio.exists() && candidatoAudio.length() > 512) {
                        s.setUrlAudioResumo(candidatoAudio.getAbsolutePath());
                        shortsAtualizados++;
                    }
                }
                if (s.getUrlPdfResumo() == null
                        || s.getUrlSlides() == null
                        || s.getUrlPdfTranscricao() == null
                        || s.getUrlAudioResumo() == null
                        || s.getQuiz() == null) {
                    precisaGerar = true;
                }
            }

            if (precisaGerar) {
                try {
                    Map<String, Object> inputSintetico = new HashMap<>();
                    inputSintetico.put("source_video_title", curso.getTitulo());
                    List<Map<String, Object>> listaShortsJson = new ArrayList<>();
                    int idx = 1;
                    for (RecursoEducacional s : shortsDoCurso) {
                        Map<String, Object> m = new HashMap<>();
                        m.put("recursoId", s.getId());
                        m.put("title", s.getTitulo());
                        m.put("clip_url", s.getUrlArquivo());
                        if (s.getUrlArquivo() != null && s.getUrlArquivo().toLowerCase().endsWith(".mp4")) {
                            m.put("transcript_json", s.getUrlArquivo().replaceAll("(?i)\\.mp4$", ".json"));
                        }
                        m.put("start_time", s.getTempoInicio() != null ? s.getTempoInicio() : 0.0);
                        m.put("end_time", s.getTempoFim() != null ? s.getTempoFim() : 0.0);
                        m.put("hook_sentence", s.getConteudoTexto() != null ? s.getConteudoTexto() : "");
                        listaShortsJson.add(m);
                        idx++;
                    }
                    inputSintetico.put("shorts", listaShortsJson);

                    File tempInput = new File(outputDir, "sync_curso_" + curso.getId() + "_" + System.currentTimeMillis() + ".json");
                    Files.writeString(tempInput.toPath(), objectMapper.writeValueAsString(inputSintetico), StandardCharsets.UTF_8);

                    JsonNode pacote = executarNodeGeradorMateriais(tempInput);
                    try { Files.deleteIfExists(tempInput.toPath()); } catch (Exception ignored) {}

                    if (pacote != null && pacote.path("shorts").isArray()) {
                        Map<Integer, JsonNode> porIndice = new HashMap<>();
                        for (JsonNode n : pacote.path("shorts")) {
                            porIndice.put(n.path("index").asInt(0), n);
                        }
                        for (int i = 0; i < shortsDoCurso.size(); i++) {
                            RecursoEducacional s = shortsDoCurso.get(i);
                            JsonNode matShort = porIndice.get(i + 1);
                            if (matShort != null) {
                                aplicarMateriaisNoRecurso(s, matShort);
                            }
                            s.setOrdem(i + 1);
                            shortsAtualizados++;
                        }
                    }
                } catch (Exception e) {
                    System.err.println("Erro ao sincronizar materiais do curso " + curso.getId() + ": " + e.getMessage());
                }
            }

            recursoEducacionalRepository.saveAll(shortsDoCurso);
        }

        return Map.of(
                "cursosProcessados", cursos.size(),
                "shortsAtualizados", shortsAtualizados,
                "recursosGlobaisRemovidos", recursosGlobaisRemovidos
        );
    }

    @Transactional
    public List<RecursoEducacional> gerarESalvarShorts(Long cursoId, GerarShortsYoutubeDTO dto) {
        Curso curso = cursoRepository.findById(cursoId)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + cursoId));

        File resultJsonFile = processarVideoOuLerJson(dto.youtubeUrl(), dto.language(), dto.numClips(), null);
        JsonNode rootNode = lerJson(resultJsonFile);

        String sourceVideoTitle = rootNode.path("source_video_title").asText("Vídeo YouTube");
        String sourceVideoUrl = rootNode.path("source_video_url").asText("");
        JsonNode shortsNode = rootNode.path("shorts");

        JsonNode pacoteMateriais = executarNodeGeradorMateriais(resultJsonFile);
        Map<Integer, JsonNode> materiaisPorIndice = new HashMap<>();
        if (pacoteMateriais != null && pacoteMateriais.path("shorts").isArray()) {
            for (JsonNode itemMat : pacoteMateriais.path("shorts")) {
                int idx = itemMat.path("index").asInt(0);
                if (idx > 0) {
                    materiaisPorIndice.put(idx, itemMat);
                }
            }
        }

        List<RecursoEducacional> recursosExistentes = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);
        int proximaOrdem = 1;
        if (!recursosExistentes.isEmpty()) {
            Integer ultimaOrdem = recursosExistentes.get(recursosExistentes.size() - 1).getOrdem();
            proximaOrdem = (ultimaOrdem != null) ? ultimaOrdem + 1 : recursosExistentes.size() + 1;
        }

        List<RecursoEducacional> novosRecursos = new ArrayList<>();

        if (Boolean.TRUE.equals(dto.incluirVideoCompleto())) {
            RecursoEducacional videoOriginal = new RecursoEducacional();
            videoOriginal.setTitulo(sourceVideoTitle);
            videoOriginal.setTipo(TipoRecurso.VIDEO);
            videoOriginal.setUrlArquivo(!sourceVideoUrl.isBlank() ? sourceVideoUrl : dto.youtubeUrl());
            videoOriginal.setConteudoTexto("Vídeo original completo: " + dto.youtubeUrl());
            videoOriginal.setOrdem(proximaOrdem++);
            videoOriginal.setCurso(curso);
            videoOriginal.validarConteudo();
            novosRecursos.add(videoOriginal);
        }

        if (shortsNode.isArray()) {
            int idxShort = 1;
            for (JsonNode shortNode : shortsNode) {
                String title = shortNode.path("title").asText("Short Educacional");
                String clipUrl = shortNode.path("clip_url").asText("");
                String hook = shortNode.path("hook_sentence").asText("");
                String viralityReason = shortNode.path("virality_reason").asText("");
                double startTime = shortNode.path("start_time").asDouble(0.0);
                double endTime = shortNode.path("end_time").asDouble(0.0);

                if (clipUrl.isBlank()) {
                    idxShort++;
                    continue;
                }

                RecursoEducacional shortRecurso = new RecursoEducacional();
                shortRecurso.setTitulo(title);
                shortRecurso.setTipo(TipoRecurso.SHORTS);
                shortRecurso.setUrlArquivo(clipUrl);
                shortRecurso.setUrlVideoOriginal(sourceVideoUrl);
                shortRecurso.setTempoInicio(startTime);
                shortRecurso.setTempoFim(endTime);

                StringBuilder textoApoio = new StringBuilder();
                if (!hook.isBlank()) {
                    textoApoio.append("Gancho: ").append(hook);
                }
                if (!viralityReason.isBlank()) {
                    if (textoApoio.length() > 0) {
                        textoApoio.append("\n\n");
                    }
                    textoApoio.append("Contexto: ").append(viralityReason);
                }

                shortRecurso.setConteudoTexto(textoApoio.toString());

                JsonNode matShort = materiaisPorIndice.get(idxShort);
                if (matShort != null) {
                    aplicarMateriaisNoRecurso(shortRecurso, matShort);
                } else {
                    preencherMetadadosDoJsonIrmao(shortRecurso);
                }

                shortRecurso.setOrdem(proximaOrdem++);
                shortRecurso.setCurso(curso);
                shortRecurso.validarConteudo();

                novosRecursos.add(shortRecurso);
                idxShort++;
            }
        }

        if (novosRecursos.isEmpty()) {
            throw new RuntimeException("Nenhum clipe foi gerado a partir do vídeo informado.");
        }

        return recursoEducacionalRepository.saveAll(novosRecursos);
    }

    private File processarVideoOuLerJson(String urlOuJson, String language, Integer numClips, String jobId) {
        File inputAsFile = new File(urlOuJson);

        if (inputAsFile.exists() && inputAsFile.isFile() && urlOuJson.toLowerCase().endsWith(".json")) {
            return inputAsFile;
        }

        File outDir = new File(outputDir);
        if (!outDir.exists()) {
            outDir.mkdirs();
        }

        long timestamp = System.currentTimeMillis();
        File resultJsonFile = new File(outDir, "result_" + timestamp + ".json");

        List<String> command = new ArrayList<>();
        command.add(resolverExecutavelPython());
        command.add("main.py");
        command.add(urlOuJson);
        command.add("--mode");
        command.add("local");

        if (language != null && !language.isBlank()) {
            command.add("--language");
            command.add(language.trim());
        } else {
            command.add("--language");
            command.add("pt");
        }

        if (numClips != null && numClips > 0) {
            command.add("--num-clips");
            command.add(String.valueOf(numClips));
        }

        command.add("--output-json");
        command.add(resultJsonFile.getAbsolutePath());

        progressoService.atualizar(
                jobId,
                22,
                "ANALISANDO_VIDEO",
                urlOuJson.startsWith("http")
                        ? "Conectando ao YouTube e baixando vídeo..."
                        : "Iniciando transcrição e análise do vídeo com IA...",
                numClips != null && numClips > 0 ? numClips : null,
                0,
                null
        );

        StringBuilder logs = new StringBuilder();
        try {
            ProcessBuilder pb = new ProcessBuilder(command);
            pb.directory(new File(scriptDir));
            pb.redirectErrorStream(true);

            Process process = pb.start();

            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    logs.append(line).append(System.lineSeparator());
                    atualizarProgressoLinhaPython(jobId, line, numClips);
                }
            }

            boolean finished = process.waitFor(30, TimeUnit.MINUTES);
            if (!finished) {
                process.destroyForcibly();
                throw new RuntimeException("Tempo limite excedido ao processar vídeo do YouTube (timeout de 30 minutos).");
            }

            if (process.exitValue() != 0 || !resultJsonFile.exists()) {
                throw new RuntimeException("Falha ao executar gerador de shorts. Código de saída: "
                        + process.exitValue() + ". Log:\n" + logs);
            }
        } catch (Exception e) {
            throw new RuntimeException("Erro ao processar vídeo com AI-Youtube-Shorts-Generator: " + e.getMessage(), e);
        }

        return resultJsonFile;
    }

    private static final java.util.regex.Pattern PADRAO_DURACAO_PYTHON =
            java.util.regex.Pattern.compile("(?:video_duration|audio_duration)=(\\d+)s");
    private static final java.util.regex.Pattern PADRAO_PROGRESSO_TRANSCRICAO =
            java.util.regex.Pattern.compile("progress=(\\d+)%\\s+pos=(\\d+)/(\\d+)s");

    private void atualizarProgressoLinhaPython(String jobId, String linha, Integer numClips) {
        if (jobId == null || jobId.isBlank() || linha == null || linha.isBlank()) return;

        java.util.regex.Matcher mDur = PADRAO_DURACAO_PYTHON.matcher(linha);
        if (mDur.find()) {
            int durSeg = parseIntSafe(mDur.group(1), 0);
            if (durSeg > 0) {
                progressoService.registrarDuracaoVideo(jobId, durSeg);
                return;
            }
        }

        java.util.regex.Matcher mProg = PADRAO_PROGRESSO_TRANSCRICAO.matcher(linha);
        if (mProg.find()) {
            int pctTrans = Math.max(0, Math.min(99, parseIntSafe(mProg.group(1), 0)));
            int posSeg = parseIntSafe(mProg.group(2), 0);
            int totalSeg = parseIntSafe(mProg.group(3), 0);
            int pctGeral = 30 + Math.round(pctTrans * 0.20f);
            progressoService.atualizar(
                    jobId,
                    pctGeral,
                    "TRANSCREVENDO",
                    String.format(
                            "Transcrevendo áudio com IA (%d%% • %s / %s)...",
                            pctTrans,
                            formatarMinSeg(posSeg),
                            formatarMinSeg(totalSeg)
                    ),
                    numClips,
                    0,
                    null,
                    totalSeg > 0 ? totalSeg : null,
                    pctTrans
            );
            return;
        }

        String lower = linha.toLowerCase();
        if (lower.contains("yt-dlp") || lower.contains("download") || lower.contains("baixando")) {
            progressoService.atualizar(jobId, 28, "BAIXANDO", "Baixando áudio e vídeo para análise...", numClips, 0, null);
        } else if (lower.contains("transcrib") || lower.contains("whisper") || lower.contains("transcri")) {
            progressoService.atualizar(jobId, 31, "TRANSCREVENDO", "Iniciando transcrição da aula com IA...", numClips, 0, null);
        } else if (lower.contains("gemini") || lower.contains("analy") || lower.contains("highlight") || lower.contains("select")) {
            progressoService.atualizar(
                    jobId,
                    52,
                    "ESTRUTURANDO",
                    numClips != null && numClips > 0
                            ? "IA selecionando os " + numClips + " melhores módulos/aulas..."
                            : "IA analisando tópicos e definindo quantos módulos compõem o curso...",
                    numClips,
                    0,
                    null
            );
        } else if (lower.contains("ffmpeg") || lower.contains("crop") || lower.contains("render") || lower.contains("clip")) {
            progressoService.atualizar(jobId, 60, "RECORTANDO", "Recortando aulas em vídeo (Desktop & Mobile)...", numClips, 0, null);
        }
    }

    private String formatarMinSeg(int segundos) {
        int total = Math.max(0, segundos);
        int min = total / 60;
        int seg = total % 60;
        return String.format("%dm%02ds", min, seg);
    }

    private void atualizarProgressoLinhaNode(String jobId, String linha, int totalFallback, String tituloCurso) {
        if (jobId == null || jobId.isBlank() || linha == null || linha.isBlank()) return;
        if (linha.startsWith("[PROGRESSO_IA]")) {
            String resto = linha.substring("[PROGRESSO_IA]".length()).trim();
            String[] partes = resto.split("\\|", 2);
            String[] fracao = partes[0].trim().split("/");
            int atual = parseIntSafe(fracao.length > 0 ? fracao[0] : "1", 1);
            int total = parseIntSafe(fracao.length > 1 ? fracao[1] : String.valueOf(totalFallback), Math.max(1, totalFallback));
            String nomeModulo = partes.length > 1 ? partes[1].trim() : ("Módulo " + atual);
            int pct = 67 + Math.round(((atual - 1) * 14.0f) / Math.max(1, total));
            progressoService.atualizar(
                    jobId,
                    pct,
                    "GERANDO_MATERIAIS",
                    String.format("Redigindo resumo, slides e quiz com IA (%d/%d): %s", atual, total, nomeModulo),
                    total,
                    Math.max(0, atual - 1),
                    tituloCurso
            );
        } else if (linha.startsWith("[PROGRESSO_MATERIAIS]")) {
            String resto = linha.substring("[PROGRESSO_MATERIAIS]".length()).trim();
            String[] partes = resto.split("\\|", 2);
            String[] fracao = partes[0].trim().split("/");
            int atual = parseIntSafe(fracao.length > 0 ? fracao[0] : "1", 1);
            int total = parseIntSafe(fracao.length > 1 ? fracao[1] : String.valueOf(totalFallback), Math.max(1, totalFallback));
            String nomeModulo = partes.length > 1 ? partes[1].trim() : ("Módulo " + atual);
            int pct = 81 + Math.round((atual * 13.0f) / Math.max(1, total));
            progressoService.atualizar(
                    jobId,
                    pct,
                    "GERANDO_MATERIAIS",
                    String.format("Gerando PDFs e áudio narrado (%d/%d): %s", atual, total, nomeModulo),
                    total,
                    atual,
                    tituloCurso
            );
        }
    }

    private int parseIntSafe(String raw, int padrao) {
        try {
            return Integer.parseInt(raw.trim());
        } catch (Exception e) {
            return padrao;
        }
    }

    private JsonNode lerJson(File jsonFile) {
        try {
            return objectMapper.readTree(jsonFile);
        } catch (Exception e) {
            throw new RuntimeException("Erro ao ler JSON de resultados: " + e.getMessage(), e);
        }
    }

    private static final Pattern PADRAO_YT_URL_ID =
            Pattern.compile("(?:youtu\\.be/|v=|/shorts/|/embed/|source_)([A-Za-z0-9_-]{11})(?:[.?&#/]|$)");

    private File obterPastaCapas() {
        File pasta = new File(outputDir, "capas");
        if (!pasta.exists()) {
            pasta.mkdirs();
        }
        return pasta;
    }

    public String construirUrlDownloadArquivo(File arquivo) {
        if (arquivo == null || !arquivo.exists()) return null;
        String base = (backendBaseUrl != null && !backendBaseUrl.isBlank())
                ? backendBaseUrl.trim().replaceAll("/+$", "")
                : "http://localhost:8080";
        return base + "/download?arquivo="
                + URLEncoder.encode(arquivo.getAbsolutePath(), StandardCharsets.UTF_8);
    }

    private String extrairYoutubeIdDeTexto(String... candidatos) {
        if (candidatos == null) return null;
        for (String c : candidatos) {
            if (c == null || c.isBlank()) continue;
            Matcher m = PADRAO_YT_URL_ID.matcher(c.trim());
            if (m.find()) {
                return m.group(1);
            }
        }
        return null;
    }

    private File baixarThumbnailYoutubeSeDisponivel(String youtubeId) {
        if (youtubeId == null || youtubeId.isBlank()) return null;
        File destino = new File(obterPastaCapas(), "capa_yt_" + youtubeId + ".jpg");
        if (destino.exists() && destino.length() > 2048) {
            return destino;
        }

        String[] variantes = {"maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"};
        for (String var : variantes) {
            String urlStr = "https://i.ytimg.com/vi/" + youtubeId + "/" + var;
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) URI.create(urlStr).toURL().openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4500);
                conn.setReadTimeout(4500);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0");
                if (conn.getResponseCode() == 200) {
                    try (InputStream in = conn.getInputStream()) {
                        Files.copy(in, destino.toPath(), StandardCopyOption.REPLACE_EXISTING);
                    }
                    if (destino.exists() && destino.length() > 2048) {
                        return destino;
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        return null;
    }

    private File extrairFrameVideoComFfmpeg(File arquivoVideo, double segundo, String nomeArquivoDestino, boolean forcarSobrescrita) {
        if (arquivoVideo == null || !arquivoVideo.exists()) return null;
        File destino = new File(obterPastaCapas(), nomeArquivoDestino);
        if (!forcarSobrescrita && destino.exists() && destino.length() > 2048) {
            return destino;
        }

        double segValido = Math.max(1.0, segundo);
        List<String> cmd = List.of(
                "ffmpeg",
                "-y",
                "-ss", String.format(Locale.US, "%.2f", segValido),
                "-i", arquivoVideo.getAbsolutePath(),
                "-frames:v", "1",
                "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720",
                "-q:v", "2",
                destino.getAbsolutePath()
        );

        try {
            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.redirectErrorStream(true);
            Process proc = pb.start();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(proc.getInputStream(), StandardCharsets.UTF_8))) {
                while (r.readLine() != null) {
                    // consome saída do ffmpeg
                }
            }
            proc.waitFor(15, TimeUnit.SECONDS);
            if (destino.exists() && destino.length() > 1500) {
                return destino;
            }
        } catch (Exception e) {
            System.err.println("Aviso ao extrair frame de capa com ffmpeg: " + e.getMessage());
        }
        return null;
    }

    public String gerarCapaPadraoDoVideo(
            String youtubeUrl,
            String sourceVideoPath,
            double duracaoSegundos,
            String tituloCurso,
            String subDescricao,
            int totalModulos
    ) {
        String ytId = extrairYoutubeIdDeTexto(youtubeUrl, sourceVideoPath);

        // 1. Prioridade máxima para vídeos do YouTube: a thumbnail oficial criada para o vídeo
        if (ytId != null) {
            File thumb = baixarThumbnailYoutubeSeDisponivel(ytId);
            if (thumb != null) {
                return construirUrlDownloadArquivo(thumb);
            }
        }

        // 2. Gera capa editorial personalizada com o título, tema e módulos do curso
        File videoFile = (sourceVideoPath != null && !sourceVideoPath.isBlank()) ? new File(sourceVideoPath) : null;
        if ((videoFile == null || !videoFile.exists()) && youtubeUrl != null && !youtubeUrl.startsWith("http")) {
            File tent = new File(youtubeUrl);
            if (tent.exists()) videoFile = tent;
        }

        double dur = duracaoSegundos > 10.0 ? duracaoSegundos : 180.0;
        File frameFundo = null;
        if (videoFile != null && videoFile.exists()) {
            String baseKey = ytId != null ? ytId : ("vid_" + Math.abs(videoFile.getAbsolutePath().hashCode()));
            double t1 = Math.max(4.0, Math.min(dur - 2.0, dur * 0.18));
            frameFundo = extrairFrameVideoComFfmpeg(videoFile, t1, "capa_frame1_" + baseKey + ".jpg", false);
        }

        String chaveEditorial = ytId != null ? ytId : ("ed_" + Math.abs((tituloCurso != null ? tituloCurso : "curso").hashCode()));
        File editorial = renderizarCapaEditorialCurso(
                tituloCurso,
                subDescricao,
                totalModulos,
                frameFundo,
                "capa_editorial_" + chaveEditorial + ".png",
                true
        );
        if (editorial != null) {
            return construirUrlDownloadArquivo(editorial);
        }
        if (frameFundo != null) {
            return construirUrlDownloadArquivo(frameFundo);
        }
        return null;
    }

    private File renderizarCapaEditorialCurso(
            String tituloBruto,
            String subDescricaoBruta,
            int totalModulos,
            File imagemFundoOpcional,
            String nomeArquivoSaida,
            boolean forcarSobrescrita
    ) {
        File destino = new File(obterPastaCapas(), nomeArquivoSaida);
        if (!forcarSobrescrita && destino.exists() && destino.length() > 4096) {
            return destino;
        }

        try {
            int largura = 1280;
            int altura = 720;
            BufferedImage canvas = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = canvas.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);

            String tituloLimpo = limparTituloParaCapa(tituloBruto);
            String textoAnalise = (tituloLimpo + " " + (subDescricaoBruta != null ? subDescricaoBruta : "")).toLowerCase(Locale.ROOT);

            // Detecta paleta e tag temática conforme o assunto do curso
            Color corPrimaria = new Color(16, 185, 129); // Verde REMIXE padrão
            Color corSecundaria = new Color(6, 78, 59);
            String tagTema = "FORMAÇÃO PRÁTICA • REMIXE";
            String siglaIcone = "RX";

            if (textoAnalise.contains("spring")) {
                corPrimaria = new Color(109, 179, 63);
                corSecundaria = new Color(20, 83, 45);
                tagTema = "BACKEND JAVA • SPRING FRAMEWORK";
                siglaIcone = "SB";
            } else if (textoAnalise.contains("angular")) {
                corPrimaria = new Color(221, 0, 49);
                corSecundaria = new Color(136, 19, 55);
                tagTema = "FRONTEND ARCHITECTURE • ANGULAR";
                siglaIcone = "NG";
            } else if (textoAnalise.contains("java")) {
                corPrimaria = new Color(245, 158, 11);
                corSecundaria = new Color(30, 58, 138);
                tagTema = "ENGENHARIA DE SOFTWARE • JAVA";
                siglaIcone = "JV";
            } else if (textoAnalise.contains("react") || textoAnalise.contains("javascript") || textoAnalise.contains("typescript")) {
                corPrimaria = new Color(14, 165, 233);
                corSecundaria = new Color(15, 23, 42);
                tagTema = "DESENVOLVIMENTO WEB • FRONTEND";
                siglaIcone = "JS";
            } else if (textoAnalise.contains("python") || textoAnalise.contains("dados") || textoAnalise.contains("ia")) {
                corPrimaria = new Color(56, 189, 248);
                corSecundaria = new Color(30, 41, 59);
                tagTema = "PYTHON & INTELIGÊNCIA ARTIFICIAL";
                siglaIcone = "PY";
            }

            // 1. Fundo: gradiente escuro profundo + imagem de fundo suavizada se existir
            GradientPaint bgGrad = new GradientPaint(0, 0, new Color(11, 17, 32), largura, altura, corSecundaria);
            g.setPaint(bgGrad);
            g.fillRect(0, 0, largura, altura);

            if (imagemFundoOpcional != null && imagemFundoOpcional.exists()) {
                try {
                    BufferedImage imgFundo = ImageIO.read(imagemFundoOpcional);
                    if (imgFundo != null) {
                        g.drawImage(imgFundo, 0, 0, largura, altura, null);
                        // Camada escura translúcida para garantir contraste perfeito de leitura
                        g.setColor(new Color(9, 14, 26, 218));
                        g.fillRect(0, 0, largura, altura);
                    }
                } catch (Exception ignored) {
                }
            }

            // 2. Brilhos geométricos e grade sutil de design editorial
            g.setPaint(new GradientPaint(0, 0, new Color(corPrimaria.getRed(), corPrimaria.getGreen(), corPrimaria.getBlue(), 65), 650, 520, new Color(0, 0, 0, 0)));
            g.fillOval(-140, -120, 740, 740);

            g.setPaint(new GradientPaint(largura - 420, altura - 420, new Color(corPrimaria.getRed(), corPrimaria.getGreen(), corPrimaria.getBlue(), 55), largura, altura, new Color(0, 0, 0, 0)));
            g.fillOval(largura - 460, altura - 420, 620, 620);

            // Moldura interna sutil
            g.setColor(new Color(255, 255, 255, 24));
            g.setStroke(new BasicStroke(2f));
            g.draw(new RoundRectangle2D.Float(44, 40, largura - 88, altura - 80, 28, 28));

            // Barra lateral de destaque na cor do tema
            g.setColor(corPrimaria);
            g.fill(new RoundRectangle2D.Float(84, 92, 10, altura - 184, 10, 10));

            // 3. Badge superior do tema
            g.setFont(new Font("SansSerif", Font.BOLD, 18));
            FontMetrics fmTag = g.getFontMetrics();
            int tagW = fmTag.stringWidth(tagTema) + 36;
            g.setColor(new Color(corPrimaria.getRed(), corPrimaria.getGreen(), corPrimaria.getBlue(), 42));
            g.fill(new RoundRectangle2D.Float(118, 92, tagW, 40, 20, 20));
            g.setColor(corPrimaria);
            g.setStroke(new BasicStroke(1.5f));
            g.draw(new RoundRectangle2D.Float(118, 92, tagW, 40, 20, 20));
            g.setColor(new Color(248, 250, 252));
            g.drawString(tagTema, 136, 118);

            // Emblema tecnológico à direita
            int badgeRightX = largura - 220;
            g.setColor(new Color(255, 255, 255, 16));
            g.fill(new RoundRectangle2D.Float(badgeRightX, 88, 128, 128, 32, 32));
            g.setColor(new Color(corPrimaria.getRed(), corPrimaria.getGreen(), corPrimaria.getBlue(), 140));
            g.setStroke(new BasicStroke(2.5f));
            g.draw(new RoundRectangle2D.Float(badgeRightX, 88, 128, 128, 32, 32));
            g.setFont(new Font("SansSerif", Font.BOLD, 46));
            FontMetrics fmSigla = g.getFontMetrics();
            int siglaX = badgeRightX + (128 - fmSigla.stringWidth(siglaIcone)) / 2;
            g.setColor(corPrimaria);
            g.drawString(siglaIcone, siglaX, 168);

            // 4. Título principal do curso (quebra automática em até 3 linhas)
            Font fonteTitulo = new Font("SansSerif", Font.BOLD, 54);
            g.setFont(fonteTitulo);
            List<String> linhasTitulo = quebrarTextoEmLinhas(tituloLimpo, g.getFontMetrics(), 860, 3);
            int yTexto = 225;
            g.setColor(Color.WHITE);
            for (String linha : linhasTitulo) {
                g.drawString(linha, 118, yTexto);
                yTexto += 68;
            }

            // 5. Subtítulo / resumo curto (até 2 linhas)
            String subLimpa = limparSubtituloParaCapa(subDescricaoBruta, totalModulos);
            g.setFont(new Font("SansSerif", Font.PLAIN, 24));
            g.setColor(new Color(203, 213, 225));
            List<String> linhasSub = quebrarTextoEmLinhas(subLimpa, g.getFontMetrics(), 920, 2);
            yTexto += 12;
            for (String linha : linhasSub) {
                g.drawString(linha, 118, yTexto);
                yTexto += 34;
            }

            // 6. Rodapé com pílulas de módulos e selo da plataforma
            int footerY = altura - 122;
            String textoModulos = (totalModulos > 0 ? totalModulos : 1)
                    + (totalModulos == 1 ? " Módulo Estruturado" : " Módulos Estruturados");
            g.setFont(new Font("SansSerif", Font.BOLD, 20));
            FontMetrics fmFoot = g.getFontMetrics();
            int modW = fmFoot.stringWidth(textoModulos) + 44;

            g.setColor(corPrimaria);
            g.fill(new RoundRectangle2D.Float(118, footerY, modW, 48, 16, 16));
            g.setColor(new Color(15, 23, 42));
            g.drawString(textoModulos, 140, footerY + 31);

            String seloMultimodal = "Vídeo • Slides PDF • Resumo • Quiz";
            int seloX = 118 + modW + 18;
            int seloW = fmFoot.stringWidth(seloMultimodal) + 44;
            g.setColor(new Color(255, 255, 255, 22));
            g.fill(new RoundRectangle2D.Float(seloX, footerY, seloW, 48, 16, 16));
            g.setColor(new Color(241, 245, 249));
            g.drawString(seloMultimodal, seloX + 22, footerY + 31);

            g.dispose();
            ImageIO.write(canvas, "png", destino);
            if (destino.exists() && destino.length() > 2048) {
                return destino;
            }
        } catch (Exception e) {
            System.err.println("Aviso ao renderizar capa editorial do curso: " + e.getMessage());
        }
        return null;
    }

    private String limparTituloParaCapa(String bruto) {
        if (bruto == null || bruto.isBlank()) return "Curso Corporativo REMIXE";
        String semHashtags = bruto.replaceAll("#\\S+", "").trim();
        String[] partesPipe = semHashtags.split("\\|");
        String principal = partesPipe[0].trim();
        if (principal.length() < 10 && partesPipe.length > 1) {
            principal = (partesPipe[0].trim() + " - " + partesPipe[1].trim()).trim();
        }
        return principal.isEmpty() ? "Curso Corporativo REMIXE" : principal;
    }

    private String limparSubtituloParaCapa(String bruto, int totalModulos) {
        if (bruto != null && !bruto.isBlank()) {
            String limpo = bruto.replaceAll("#\\S+", "").replaceAll("\\s+", " ").trim();
            if (!limpo.isEmpty()) return limpo;
        }
        return "Trilha completa com " + Math.max(1, totalModulos) + " aulas estruturadas, materiais em PDF e avaliação de fixação.";
    }

    private List<String> quebrarTextoEmLinhas(String texto, FontMetrics fm, int larguraMax, int maxLinhas) {
        List<String> linhas = new ArrayList<>();
        if (texto == null || texto.isBlank()) return linhas;
        String[] palavras = texto.trim().split("\\s+");
        StringBuilder atual = new StringBuilder();

        for (int i = 0; i < palavras.length; i++) {
            String p = palavras[i];
            String tentativa = atual.length() == 0 ? p : atual + " " + p;
            if (fm.stringWidth(tentativa) <= larguraMax) {
                atual.setLength(0);
                atual.append(tentativa);
            } else {
                if (linhas.size() + 1 >= maxLinhas) {
                    String truncada = atual.toString();
                    while (fm.stringWidth(truncada + "...") > larguraMax && truncada.length() > 5) {
                        truncada = truncada.substring(0, truncada.length() - 1).trim();
                    }
                    linhas.add(truncada + "...");
                    return linhas;
                }
                if (atual.length() > 0) {
                    linhas.add(atual.toString());
                }
                atual.setLength(0);
                atual.append(p);
            }
        }
        if (atual.length() > 0 && linhas.size() < maxLinhas) {
            linhas.add(atual.toString());
        }
        return linhas;
    }

    @Transactional
    public Map<String, String> regerarCapaEditorialParaCurso(Long cursoId) {
        Curso curso = cursoRepository.findById(cursoId)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + cursoId));
        List<RecursoEducacional> recursos = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);

        File frameFundo = null;
        for (RecursoEducacional r : recursos) {
            String cam = r.getUrlVideoOriginal() != null && !r.getUrlVideoOriginal().isBlank()
                    ? r.getUrlVideoOriginal()
                    : r.getUrlArquivo();
            if (cam != null && !cam.isBlank()) {
                File f = new File(cam);
                if (f.exists()) {
                    frameFundo = extrairFrameVideoComFfmpeg(f, 15.0, "capa_bg_curso_" + cursoId + ".jpg", false);
                    break;
                }
            }
        }

        File editorial = renderizarCapaEditorialCurso(
                curso.getTitulo(),
                curso.getSubDescricao(),
                recursos.size(),
                frameFundo,
                "capa_editorial_curso_" + cursoId + "_" + System.currentTimeMillis() + ".png",
                true
        );
        if (editorial == null) {
            throw new RuntimeException("Não foi possível gerar a capa editorial para o curso.");
        }

        String url = construirUrlDownloadArquivo(editorial);
        curso.setImagemCapa(url);
        cursoRepository.save(curso);
        return Map.of("imagemCapa", url);
    }

    @Transactional
    public List<Map<String, String>> listarOuGerarOpcoesCapaCurso(Long cursoId) {
        Curso curso = cursoRepository.findById(cursoId)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + cursoId));
        List<RecursoEducacional> recursos = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);

        String sourceVideoPath = null;
        String fallbackClipPath = null;
        double maxFim = 0.0;

        for (RecursoEducacional r : recursos) {
            if (sourceVideoPath == null && r.getUrlVideoOriginal() != null && !r.getUrlVideoOriginal().isBlank()) {
                File f = new File(r.getUrlVideoOriginal());
                if (f.exists()) sourceVideoPath = f.getAbsolutePath();
            }
            if (fallbackClipPath == null && r.getUrlArquivo() != null && !r.getUrlArquivo().isBlank()) {
                String lower = r.getUrlArquivo().toLowerCase(Locale.ROOT);
                if (lower.endsWith(".mp4") || lower.endsWith(".webm") || lower.endsWith(".mov") || lower.endsWith(".mkv")) {
                    File f = new File(r.getUrlArquivo());
                    if (f.exists()) fallbackClipPath = f.getAbsolutePath();
                }
            }
            if (r.getTempoFim() != null && r.getTempoFim() > maxFim) {
                maxFim = r.getTempoFim();
            }
        }

        String caminhoVideo = sourceVideoPath != null ? sourceVideoPath : fallbackClipPath;
        File arquivoVideo = caminhoVideo != null ? new File(caminhoVideo) : null;
        String ytId = extrairYoutubeIdDeTexto(sourceVideoPath, fallbackClipPath);
        double dur = maxFim > 15.0 ? maxFim : 180.0;

        List<Map<String, String>> opcoes = new ArrayList<>();

        // 1. Capa Original do Vídeo (YouTube) em 1º lugar quando disponível
        if (ytId != null) {
            File thumb = baixarThumbnailYoutubeSeDisponivel(ytId);
            if (thumb != null) {
                Map<String, String> item = new LinkedHashMap<>();
                item.put("id", "yt");
                item.put("rotulo", "Capa Original do Vídeo");
                item.put("url", construirUrlDownloadArquivo(thumb));
                opcoes.add(item);
            }
        }

        // 2. Capa Editorial gerada automaticamente com o Título, Tema e Módulos do Curso
        File frameBase = null;
        if (arquivoVideo != null && arquivoVideo.exists()) {
            String baseKey = ytId != null ? ytId : ("curso_" + cursoId);
            frameBase = extrairFrameVideoComFfmpeg(
                    arquivoVideo,
                    Math.max(4.0, Math.min(dur - 2.0, dur * 0.25)),
                    "capa_frame1_" + baseKey + ".jpg",
                    false
            );
        }

        File editorial = renderizarCapaEditorialCurso(
                curso.getTitulo(),
                curso.getSubDescricao(),
                recursos.size(),
                frameBase,
                "capa_editorial_curso_" + cursoId + ".png",
                true
        );
        if (editorial != null) {
            Map<String, String> item = new LinkedHashMap<>();
            item.put("id", "editorial");
            item.put("rotulo", "Capa Temática do Curso (Gerada)");
            item.put("url", construirUrlDownloadArquivo(editorial));
            opcoes.add(item);
        }

        // 3. Frames adicionais do vídeo caso o autor queira uma cena específica
        if (arquivoVideo != null && arquivoVideo.exists()) {
            String baseKey = ytId != null ? ytId : ("curso_" + cursoId);
            double[] tempos = {
                    Math.max(3.0, Math.min(dur - 2.0, dur * 0.16)),
                    Math.max(6.0, Math.min(dur - 2.0, dur * 0.48)),
                    Math.max(10.0, Math.min(dur - 2.0, dur * 0.78))
            };
            String[] rotulos = {
                    "Cena do Vídeo (Início)",
                    "Cena do Vídeo (Meio)",
                    "Cena do Vídeo (Final)"
            };
            for (int i = 0; i < tempos.length; i++) {
                File f = extrairFrameVideoComFfmpeg(
                        arquivoVideo,
                        tempos[i],
                        "capa_frame" + (i + 1) + "_" + baseKey + ".jpg",
                        false
                );
                if (f != null) {
                    Map<String, String> item = new LinkedHashMap<>();
                    item.put("id", "frame" + (i + 1));
                    item.put("rotulo", rotulos[i]);
                    item.put("url", construirUrlDownloadArquivo(f));
                    opcoes.add(item);
                }
            }
        }

        if ((curso.getImagemCapa() == null || curso.getImagemCapa().isBlank() || curso.getImagemCapa().contains("capa_frame1_"))
                && !opcoes.isEmpty()) {
            curso.setImagemCapa(opcoes.get(0).get("url"));
            cursoRepository.save(curso);
        }

        return opcoes;
    }

    @Transactional
    public Map<String, String> capturarCapaDeFrameDoCurso(Long cursoId, double segundo, Long recursoId) {
        Curso curso = cursoRepository.findById(cursoId)
                .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + cursoId));
        List<RecursoEducacional> recursos = recursoEducacionalRepository.findByCursoIdOrderByOrdemAsc(cursoId);

        RecursoEducacional alvo = null;
        if (recursoId != null) {
            for (RecursoEducacional r : recursos) {
                if (recursoId.equals(r.getId())) {
                    alvo = r;
                    break;
                }
            }
        }
        if (alvo == null && !recursos.isEmpty()) {
            alvo = recursos.get(0);
        }

        File arquivoVideo = null;
        double segundoAbsoluto = Math.max(0.5, segundo);

        if (alvo != null) {
            if (alvo.getUrlVideoOriginal() != null && !alvo.getUrlVideoOriginal().isBlank()) {
                File orig = new File(alvo.getUrlVideoOriginal());
                if (orig.exists()) {
                    arquivoVideo = orig;
                    if (recursoId != null && alvo.getTempoInicio() != null && alvo.getTempoInicio() > 0) {
                        segundoAbsoluto = alvo.getTempoInicio() + Math.max(0.0, segundo);
                    }
                }
            }
            if (arquivoVideo == null && alvo.getUrlArquivo() != null && !alvo.getUrlArquivo().isBlank()) {
                File clip = new File(alvo.getUrlArquivo());
                if (clip.exists()) {
                    arquivoVideo = clip;
                    segundoAbsoluto = Math.max(0.5, segundo);
                }
            }
        }

        if (arquivoVideo == null || !arquivoVideo.exists()) {
            throw new IllegalArgumentException("Nenhum arquivo de vídeo encontrado neste curso para capturar a capa.");
        }

        String nomeArquivo = "capa_captura_curso_" + cursoId + "_" + System.currentTimeMillis() + ".jpg";
        File frame = extrairFrameVideoComFfmpeg(arquivoVideo, segundoAbsoluto, nomeArquivo, true);
        if (frame == null) {
            throw new RuntimeException("Não foi possível extrair o frame do vídeo neste instante.");
        }

        String url = construirUrlDownloadArquivo(frame);
        curso.setImagemCapa(url);
        cursoRepository.save(curso);
        return Map.of("imagemCapa", url);
    }

    @Transactional
    public Map<String, Object> sincronizarCapasDeTodosOsCursos() {
        List<Curso> todos = cursoRepository.findAll();
        int atualizados = 0;
        for (Curso c : todos) {
            List<Map<String, String>> opcoes = listarOuGerarOpcoesCapaCurso(c.getId());
            if (!opcoes.isEmpty()) {
                c.setImagemCapa(opcoes.get(0).get("url"));
                cursoRepository.save(c);
                atualizados++;
            }
        }
        return Map.of("totalCursos", todos.size(), "cursosComCapaReal", atualizados);
    }
}
