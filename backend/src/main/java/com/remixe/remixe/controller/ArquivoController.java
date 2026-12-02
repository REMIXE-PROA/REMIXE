package com.remixe.remixe.controller;

import com.remixe.remixe.dto.curso.PublicarCursoVideoDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.TipoRecurso;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.RecursoEducacionalRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import com.remixe.remixe.service.ProgressoCriacaoCursoService;
import com.remixe.remixe.service.QuizDinamicoService;
import com.remixe.remixe.service.YoutubeShortsService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLDecoder;
import java.nio.ByteBuffer;
import java.nio.channels.SeekableByteChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.AccessDeniedException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@RestController
@CrossOrigin(origins = "*")
public class ArquivoController {

    private static final long TAMANHO_CHUNK_STREAMING = 1024L * 1024L;

    private static final Map<String, MediaType> MEDIA_TYPES_POR_EXTENSAO = Map.ofEntries(
            Map.entry(".mp4", MediaType.valueOf("video/mp4")),
            Map.entry(".webm", MediaType.valueOf("video/webm")),
            Map.entry(".mov", MediaType.valueOf("video/quicktime")),
            Map.entry(".mkv", MediaType.valueOf("video/x-matroska")),
            Map.entry(".mp3", MediaType.valueOf("audio/mpeg")),
            Map.entry(".wav", MediaType.valueOf("audio/wav")),
            Map.entry(".m4a", MediaType.valueOf("audio/mp4")),
            Map.entry(".ogg", MediaType.valueOf("audio/ogg")),
            Map.entry(".pdf", MediaType.APPLICATION_PDF),
            Map.entry(".png", MediaType.IMAGE_PNG),
            Map.entry(".jpg", MediaType.IMAGE_JPEG),
            Map.entry(".jpeg", MediaType.IMAGE_JPEG),
            Map.entry(".webp", MediaType.valueOf("image/webp")),
            Map.entry(".pptx", MediaType.valueOf("application/vnd.openxmlformats-officedocument.presentationml.presentation")),
            Map.entry(".ppt", MediaType.valueOf("application/vnd.ms-powerpoint")),
            Map.entry(".docx", MediaType.valueOf("application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
            Map.entry(".txt", MediaType.TEXT_PLAIN)
    );

    private static final Set<String> EXTENSOES_BLOQUEADAS = Set.of(
            ".properties", ".yml", ".yaml", ".env", ".json", ".xml", ".sql",
            ".py", ".sh", ".bat", ".cmd", ".ps1", ".exe", ".dll", ".jar", ".class", ".java"
    );

    @Value("${shorts-generator.output-dir:C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator/output}")
    private String outputDir;

    @Autowired
    private YoutubeShortsService youtubeShortsService;

    @Autowired
    private ProgressoCriacaoCursoService progressoCriacaoCursoService;

    @Autowired
    private QuizDinamicoService quizDinamicoService;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private RecursoEducacionalRepository recursoRepository;

    @GetMapping("/download")
    public ResponseEntity<?> baixarOuTransmitirArquivo(
            @RequestParam("arquivo") String caminhoArquivo,
            @RequestHeader HttpHeaders requestHeaders) {
        try {
            Path arquivoSeguro = resolverArquivoSeguro(caminhoArquivo);
            if (arquivoSeguro == null) {
                return ResponseEntity.notFound().build();
            }

            Resource resource = new FileSystemResource(arquivoSeguro);
            long tamanhoTotal = Files.size(arquivoSeguro);
            String nomeArquivo = arquivoSeguro.getFileName().toString();
            MediaType mediaType = determinarMediaType(nomeArquivo);
            String disposition = construirContentDisposition(nomeArquivo, mediaType);

            List<HttpRange> ranges = requestHeaders.getRange();
            if (!ranges.isEmpty()) {
                HttpRange range = ranges.get(0);
                long inicio = range.getRangeStart(tamanhoTotal);
                long fimSolicitado = range.getRangeEnd(tamanhoTotal);
                if (inicio >= tamanhoTotal || fimSolicitado < inicio) {
                    return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                            .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                            .header(HttpHeaders.CONTENT_RANGE, "bytes */" + tamanhoTotal)
                            .build();
                }

                long fim = Math.min(fimSolicitado, inicio + TAMANHO_CHUNK_STREAMING - 1);
                long rangeLength = (fim - inicio) + 1;
                Resource trechoResource = criarResourcePorIntervalo(arquivoSeguro, nomeArquivo, inicio, rangeLength);

                return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                        .contentType(mediaType)
                        .contentLength(rangeLength)
                        .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                        .header(HttpHeaders.CONTENT_RANGE, "bytes " + inicio + "-" + fim + "/" + tamanhoTotal)
                        .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                        .body(trechoResource);
            }

            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .contentLength(tamanhoTotal)
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                    .body(resource);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("erro", "Acesso negado ao caminho solicitado."));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE).build();
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("erro", "Não foi possível ler o arquivo solicitado."));
        }
    }

    private Path resolverArquivoSeguro(String caminhoArquivo) throws IOException {
        if (caminhoArquivo == null || caminhoArquivo.isBlank() || caminhoArquivo.contains("\0")) {
            throw new AccessDeniedException("Caminho inválido.");
        }

        Path raizPermitida = obterRaizPermitida();
        Path raizUploads = raizPermitida.resolve("uploads").normalize();
        String caminhoLimpo = caminhoArquivo.trim().replace('\\', '/');

        // Normaliza caminhos absolutos salvos em outro ambiente/máquina extraindo o sufixo relativo a /output/
        int idxOutput = caminhoLimpo.toLowerCase(Locale.ROOT).lastIndexOf("/output/");
        String sufixoPortatil = idxOutput >= 0
                ? caminhoLimpo.substring(idxOutput + "/output/".length())
                : null;

        Path candidato = null;
        try {
            if (sufixoPortatil != null && !sufixoPortatil.isBlank() && !sufixoPortatil.contains("..")) {
                Path portatil = raizPermitida.resolve(sufixoPortatil).normalize();
                if (portatil.startsWith(raizPermitida) && Files.exists(portatil)) {
                    candidato = portatil;
                }
            }

            if (candidato == null) {
                Path informado = Paths.get(caminhoLimpo);
                if (informado.isAbsolute()) {
                    Path normalizado = informado.toAbsolutePath().normalize();
                    if (!normalizado.startsWith(raizPermitida)) {
                        throw new AccessDeniedException("Caminho fora do diretório permitido.");
                    }
                    candidato = normalizado;
                } else {
                    Path naRaiz = raizPermitida.resolve(informado).normalize();
                    if (!naRaiz.startsWith(raizPermitida)) {
                        throw new AccessDeniedException("Tentativa de travessia de diretório bloqueada.");
                    }
                    if (Files.exists(naRaiz)) {
                        candidato = naRaiz;
                    } else {
                        Path emUploads = raizUploads.resolve(informado).normalize();
                        if (!emUploads.startsWith(raizPermitida)) {
                            throw new AccessDeniedException("Tentativa de travessia de diretório bloqueada.");
                        }
                        candidato = emUploads;
                    }
                }
            }
        } catch (InvalidPathException e) {
            throw new AccessDeniedException("Formato de caminho inválido.");
        }

        if (!Files.exists(candidato)) {
            return null;
        }

        Path real = candidato.toRealPath();
        if (!real.startsWith(raizPermitida)) {
            throw new AccessDeniedException("Destino simbólico fora do diretório permitido.");
        }
        if (!Files.isRegularFile(real)) {
            return null;
        }

        String extensao = extrairExtensao(real.getFileName().toString());
        if (EXTENSOES_BLOQUEADAS.contains(extensao)) {
            throw new AccessDeniedException("Tipo de arquivo não autorizado para download.");
        }

        return real;
    }

    private Path obterRaizPermitida() throws IOException {
        Path base = Paths.get(outputDir).toAbsolutePath().normalize();
        return Files.exists(base) ? base.toRealPath() : base;
    }

    private Resource criarResourcePorIntervalo(
            Path arquivo,
            String nomeArquivo,
            long inicio,
            long rangeLength) throws IOException {
        SeekableByteChannel channel = Files.newByteChannel(arquivo, StandardOpenOption.READ);
        try {
            channel.position(inicio);
        } catch (IOException e) {
            channel.close();
            throw e;
        }

        InputStream boundedStream = new InputStream() {
            private long restante = rangeLength;

            @Override
            public int read() throws IOException {
                if (restante <= 0) {
                    return -1;
                }
                ByteBuffer single = ByteBuffer.allocate(1);
                int n = channel.read(single);
                if (n <= 0) {
                    return -1;
                }
                restante--;
                return single.get(0) & 0xFF;
            }

            @Override
            public int read(byte[] b, int off, int len) throws IOException {
                if (restante <= 0) {
                    return -1;
                }
                int paraLer = (int) Math.min(len, restante);
                ByteBuffer buf = ByteBuffer.wrap(b, off, paraLer);
                int lidos = channel.read(buf);
                if (lidos > 0) {
                    restante -= lidos;
                }
                return lidos;
            }

            @Override
            public void close() throws IOException {
                channel.close();
            }
        };

        return new InputStreamResource(boundedStream) {
            @Override
            public long contentLength() {
                return rangeLength;
            }

            @Override
            public String getFilename() {
                return nomeArquivo;
            }
        };
    }

    private MediaType determinarMediaType(String nomeArquivo) {
        String ext = extrairExtensao(nomeArquivo);
        return MEDIA_TYPES_POR_EXTENSAO.getOrDefault(ext, MediaType.APPLICATION_OCTET_STREAM);
    }

    private String extrairExtensao(String nomeArquivo) {
        String lower = nomeArquivo.toLowerCase(Locale.ROOT);
        int idx = lower.lastIndexOf('.');
        return idx >= 0 ? lower.substring(idx) : "";
    }

    private String construirContentDisposition(String nomeArquivo, MediaType mediaType) {
        String nomeSeguro = nomeArquivo.replaceAll("[\r\n\"\\\\]", "_");
        boolean exibirInline =
                MediaType.APPLICATION_PDF.equals(mediaType)
                        || "video".equals(mediaType.getType())
                        || "audio".equals(mediaType.getType())
                        || "image".equals(mediaType.getType());
        String modo = exibirInline ? "inline" : "attachment";
        return modo + "; filename=\"" + nomeSeguro + "\"";
    }

    public record QuizRequestDTO(
            Long recursoId,
            Long cursoId,
            Integer numero,
            List<String> evitar
    ) {
    }

    @GetMapping("/quiz")
    public ResponseEntity<Map<String, String>> obterQuizGet(
            @RequestParam(value = "recursoId", required = false) Long recursoId,
            @RequestParam(value = "cursoId", required = false) Long cursoId,
            @RequestParam(value = "numero", required = false, defaultValue = "1") int numero,
            @RequestParam(value = "evitar", required = false) List<String> evitar) {
        return gerarRespostaQuiz(recursoId, cursoId, numero, evitar);
    }

    @PostMapping("/quiz")
    public ResponseEntity<Map<String, String>> obterQuizPost(@RequestBody(required = false) QuizRequestDTO body) {
        Long recursoId = body != null ? body.recursoId() : null;
        Long cursoId = body != null ? body.cursoId() : null;
        int numero = (body != null && body.numero() != null) ? body.numero() : 1;
        List<String> evitar = body != null ? body.evitar() : List.of();
        return gerarRespostaQuiz(recursoId, cursoId, numero, evitar);
    }

    private ResponseEntity<Map<String, String>> gerarRespostaQuiz(
            Long recursoId,
            Long cursoId,
            int numero,
            List<String> evitar) {

        RecursoEducacional recurso = null;
        if (recursoId != null) {
            recurso = recursoRepository.findById(recursoId).orElse(null);
        }

        Curso curso = null;
        if (cursoId != null) {
            curso = cursoRepository.findById(cursoId).orElse(null);
        } else if (recurso != null) {
            curso = recurso.getCurso();
        }
        if (curso == null && recurso == null) {
            List<Curso> todos = cursoRepository.findAll();
            if (!todos.isEmpty()) {
                curso = todos.get(todos.size() - 1);
            }
        }

        Map<String, String> questao = quizDinamicoService.gerarQuestaoDinamica(recurso, curso, evitar, numero);
        return ResponseEntity.ok(questao);
    }

    public record TutorRequestDTO(
            Long recursoId,
            Long cursoId,
            String pergunta,
            List<Map<String, String>> historico
    ) {
    }

    @PostMapping("/tutor/perguntar")
    public ResponseEntity<Map<String, String>> perguntarTutor(@RequestBody(required = false) TutorRequestDTO body) {
        Long recursoId = body != null ? body.recursoId() : null;
        Long cursoId = body != null ? body.cursoId() : null;
        String pergunta = body != null ? body.pergunta() : "";
        List<Map<String, String>> historico = body != null ? body.historico() : List.of();

        RecursoEducacional recurso = recursoId != null ? recursoRepository.findById(recursoId).orElse(null) : null;
        Curso curso = cursoId != null
                ? cursoRepository.findById(cursoId).orElse(null)
                : (recurso != null ? recurso.getCurso() : null);

        Map<String, String> resp = quizDinamicoService.responderDuvidaAula(recurso, curso, pergunta, historico);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/cursos/sincronizar-materiais-shorts")
    public ResponseEntity<Map<String, Object>> sincronizarMateriaisShorts(
            @RequestParam(value = "cursoId", required = false) Long cursoId) {
        Map<String, Object> resultado = youtubeShortsService.sincronizarMateriaisPorShortDeCurso(cursoId);
        return ResponseEntity.ok(resultado);
    }

    @PostMapping("/cursos/{id:[0-9]+}/upload-capa")
    public ResponseEntity<?> receberUploadCapaCurso(
            @PathVariable Long id,
            @RequestHeader(value = "x-nome-arquivo", required = false, defaultValue = "capa.jpg") String nomeCodificado,
            HttpServletRequest request) {
        try {
            Curso curso = cursoRepository.findById(id)
                    .orElseThrow(() -> new IllegalArgumentException("Curso não encontrado com ID: " + id));
            String nomeOriginal = URLDecoder.decode(nomeCodificado, StandardCharsets.UTF_8);
            File pastaCapas = new File(outputDir, "capas");
            if (!pastaCapas.exists()) {
                pastaCapas.mkdirs();
            }
            String nomeSeguro = "capa_custom_" + id + "_" + System.currentTimeMillis() + "_"
                    + nomeOriginal.replaceAll("[^a-zA-Z0-9._-]", "_");
            File arquivoSalvo = new File(pastaCapas, nomeSeguro);
            Files.copy(request.getInputStream(), arquivoSalvo.toPath(), StandardCopyOption.REPLACE_EXISTING);

            String urlCapa = youtubeShortsService.construirUrlDownloadArquivo(arquivoSalvo);
            curso.setImagemCapa(urlCapa);
            cursoRepository.save(curso);
            return ResponseEntity.ok(Map.of("imagemCapa", urlCapa));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("erro", "Falha ao salvar imagem de capa: " + e.getMessage()));
        }
    }

    @PostMapping("/upload")
    public ResponseEntity<?> receberUploadArquivo(
            @RequestHeader(value = "x-nome-arquivo", required = false, defaultValue = "arquivo.mp4") String nomeCodificado,
            @RequestHeader(value = "x-titulo-curso", required = false) String tituloCursoCodificado,
            @RequestHeader(value = "x-descricao-curso", required = false) String descricaoCursoCodificada,
            @RequestHeader(value = "x-autor-id", required = false) Long autorIdHeader,
            @RequestHeader(value = "x-job-id", required = false) String jobId,
            @RequestHeader(value = "x-num-clips", required = false) Integer numClipsHeader,
            @RequestHeader(value = "x-video-duracao", required = false) Integer duracaoVideoHeader,
            @RequestHeader(value = "x-visibilidade", required = false) String visibilidadeHeader,
            @RequestHeader(value = "x-async", required = false, defaultValue = "false") boolean async,
            HttpServletRequest request) {

        String jobIdFinal = (jobId != null && !jobId.isBlank())
                ? jobId
                : (async ? "job-" + System.currentTimeMillis() : null);

        try {
            String nomeOriginal = URLDecoder.decode(nomeCodificado, StandardCharsets.UTF_8);
            String tituloInformado = tituloCursoCodificado != null && !tituloCursoCodificado.isBlank()
                    ? URLDecoder.decode(tituloCursoCodificado, StandardCharsets.UTF_8)
                    : null;
            String descricaoInformada = descricaoCursoCodificada != null && !descricaoCursoCodificada.isBlank()
                    ? URLDecoder.decode(descricaoCursoCodificada, StandardCharsets.UTF_8)
                    : null;

            String nomeMinusculo = nomeOriginal.toLowerCase();
            boolean ehVideo = nomeMinusculo.endsWith(".mp4") || nomeMinusculo.endsWith(".mkv")
                    || nomeMinusculo.endsWith(".webm") || nomeMinusculo.endsWith(".mov");
            Integer numClipsValido = (numClipsHeader != null && numClipsHeader > 0) ? numClipsHeader : null;
            List<Departamento> visibilidade = parsearVisibilidadeHeader(visibilidadeHeader);

            progressoCriacaoCursoService.iniciar(
                    jobIdFinal,
                    ehVideo ? "VIDEO_UPLOAD" : "ARQUIVO_DOC",
                    ehVideo ? numClipsValido : 1,
                    "Recebendo arquivo \"" + nomeOriginal + "\" no servidor..."
            );
            if (ehVideo && duracaoVideoHeader != null && duracaoVideoHeader > 0) {
                progressoCriacaoCursoService.registrarDuracaoVideo(jobIdFinal, duracaoVideoHeader);
            }

            File pastaUploads = new File(outputDir, "uploads");
            if (!pastaUploads.exists()) {
                pastaUploads.mkdirs();
            }

            String nomeSeguro = System.currentTimeMillis() + "_" + nomeOriginal.replaceAll("[^a-zA-Z0-9._-]", "_");
            File arquivoSalvo = new File(pastaUploads, nomeSeguro);

            Files.copy(request.getInputStream(), arquivoSalvo.toPath(), StandardCopyOption.REPLACE_EXISTING);

            Usuario autor = null;
            if (autorIdHeader != null) {
                autor = usuarioRepository.findById(autorIdHeader).orElse(null);
            }
            if (autor == null) {
                List<Usuario> todosUsuarios = usuarioRepository.findAll();
                if (todosUsuarios.isEmpty()) {
                    throw new IllegalStateException("Nenhum usuário/autor cadastrado no banco. Cadastre uma empresa/usuário primeiro.");
                }
                autor = todosUsuarios.get(0);
            }
            final Usuario autorFinal = autor;

            if (async) {
                progressoCriacaoCursoService.executarEmBackground(jobIdFinal, () ->
                        processarArquivoUploadNoServidor(
                                arquivoSalvo,
                                nomeOriginal,
                                nomeMinusculo,
                                ehVideo,
                                tituloInformado,
                                descricaoInformada,
                                autorFinal,
                                visibilidade,
                                numClipsValido,
                                jobIdFinal
                        )
                );
                return ResponseEntity.accepted().body(Map.of(
                        "jobId", jobIdFinal,
                        "status", "PROCESSANDO"
                ));
            }

            Curso salvo = processarArquivoUploadNoServidor(
                    arquivoSalvo,
                    nomeOriginal,
                    nomeMinusculo,
                    ehVideo,
                    tituloInformado,
                    descricaoInformada,
                    autorFinal,
                    visibilidade,
                    numClipsValido,
                    jobIdFinal
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(salvo);

        } catch (Exception e) {
            progressoCriacaoCursoService.falhar(jobIdFinal, e.getMessage());
            throw new RuntimeException("Erro ao receber upload de arquivo: " + e.getMessage(), e);
        }
    }

    private Curso processarArquivoUploadNoServidor(
            File arquivoSalvo,
            String nomeOriginal,
            String nomeMinusculo,
            boolean ehVideo,
            String tituloInformado,
            String descricaoInformada,
            Usuario autor,
            List<Departamento> visibilidade,
            Integer numClipsValido,
            String jobIdFinal
    ) {
        if (ehVideo) {
            progressoCriacaoCursoService.atualizar(
                    jobIdFinal,
                    20,
                    "ANALISANDO_VIDEO",
                    "Arquivo salvo! Iniciando transcrição e divisão de módulos com IA...",
                    numClipsValido,
                    0,
                    tituloInformado
            );

            PublicarCursoVideoDTO dto = new PublicarCursoVideoDTO(
                    arquivoSalvo.getAbsolutePath(),
                    autor.getId(),
                    visibilidade,
                    numClipsValido
            );
            return youtubeShortsService.publicarCursoPorVideo(dto, jobIdFinal, tituloInformado, descricaoInformada);
        }

        // Se for PDF, Slides (.pptx) ou Imagem, cria o Curso e anexa os materiais gerados diretamente no recurso principal
        Curso novoCurso = new Curso();
        String tituloPadrao = nomeOriginal.contains(".")
                ? nomeOriginal.substring(0, nomeOriginal.lastIndexOf('.'))
                : nomeOriginal;
        novoCurso.setTitulo(tituloInformado != null && !tituloInformado.isBlank() ? tituloInformado : tituloPadrao);
        novoCurso.setSubDescricao("Trilha multimodal gerada por IA a partir de " + nomeOriginal);
        novoCurso.setDescricao(descricaoInformada != null && !descricaoInformada.isBlank()
                ? descricaoInformada
                : "Material enviado por upload: " + nomeOriginal);
        novoCurso.setCargaHoraria(1);
        novoCurso.setAutor(autor);
        novoCurso.setEmpresa(autor.getEmpresa());
        if (visibilidade != null && !visibilidade.isEmpty()) {
            novoCurso.setVisibilidade(visibilidade);
        }
        if (nomeMinusculo.endsWith(".png") || nomeMinusculo.endsWith(".jpg")
                || nomeMinusculo.endsWith(".jpeg") || nomeMinusculo.endsWith(".webp")) {
            novoCurso.setImagemCapa(youtubeShortsService.construirUrlDownloadArquivo(arquivoSalvo));
        }
        // Aguarda aprovação e publicação explícita do admin no Passo 3
        novoCurso.setAtivo(false);
        Curso cursoSalvo = cursoRepository.save(novoCurso);

        RecursoEducacional recursoOriginal = new RecursoEducacional();
        recursoOriginal.setTitulo(novoCurso.getTitulo());
        recursoOriginal.setNomeModulo("Aulas do Curso");
        if (nomeMinusculo.endsWith(".pptx") || nomeMinusculo.endsWith(".ppt")) {
            recursoOriginal.setTipo(TipoRecurso.SLIDES);
        } else if (nomeMinusculo.endsWith(".png") || nomeMinusculo.endsWith(".jpg")
                || nomeMinusculo.endsWith(".jpeg") || nomeMinusculo.endsWith(".webp")) {
            recursoOriginal.setTipo(TipoRecurso.IMAGEM);
        } else {
            recursoOriginal.setTipo(TipoRecurso.DOCUMENTO);
        }
        recursoOriginal.setUrlArquivo(arquivoSalvo.getAbsolutePath());
        recursoOriginal.setConteudoTexto("Material base da aula: " + nomeOriginal);
        recursoOriginal.setOrdem(1);
        recursoOriginal.setCurso(cursoSalvo);

        List<RecursoEducacional> recursosParaSalvar = List.of(recursoOriginal);
        if (nomeMinusculo.endsWith(".pdf") || nomeMinusculo.endsWith(".pptx")) {
            progressoCriacaoCursoService.atualizar(
                    jobIdFinal,
                    45,
                    "GERANDO_MATERIAIS",
                    "Extraindo texto de \"" + nomeOriginal + "\", dividindo em módulos e gerando materiais...",
                    1,
                    0,
                    cursoSalvo.getTitulo()
            );
            recursosParaSalvar = youtubeShortsService.anexarMateriaisNoRecursoPrincipal(
                    arquivoSalvo, recursoOriginal, cursoSalvo, jobIdFinal
            );
        }

        progressoCriacaoCursoService.atualizar(
                jobIdFinal,
                94,
                "SALVANDO",
                "Salvando módulos e materiais na plataforma...",
                recursosParaSalvar.size(),
                recursosParaSalvar.size(),
                cursoSalvo.getTitulo()
        );

        List<RecursoEducacional> salvos = recursoRepository.saveAll(recursosParaSalvar);
        cursoSalvo.setRecursos(salvos);
        progressoCriacaoCursoService.concluir(
                jobIdFinal,
                salvos.size(),
                cursoSalvo.getTitulo(),
                "Processamento concluído! \"" + cursoSalvo.getTitulo() + "\" estruturado com "
                        + salvos.size() + (salvos.size() == 1 ? " módulo." : " módulos.") + " Avance para revisar e publicar.",
                cursoSalvo.getId()
        );
        return cursoSalvo;
    }

    private List<Departamento> parsearVisibilidadeHeader(String visibilidadeHeader) {
        if (visibilidadeHeader == null || visibilidadeHeader.isBlank()) {
            return null;
        }
        List<Departamento> lista = new java.util.ArrayList<>();
        for (String item : visibilidadeHeader.split(",")) {
            String limpo = item.trim().toUpperCase(Locale.ROOT);
            if (limpo.isEmpty()) continue;
            try {
                lista.add(Departamento.valueOf(limpo));
            } catch (IllegalArgumentException ignored) {
            }
        }
        return lista.isEmpty() ? null : lista;
    }
}
