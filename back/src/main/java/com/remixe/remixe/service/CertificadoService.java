package com.remixe.remixe.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageConfig;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.remixe.remixe.dto.certificado.CertificadoPublicoDTO;
import com.remixe.remixe.model.Certificado;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.Matricula;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.StatusMatricula;
import com.remixe.remixe.repository.CertificadoRepository;
import com.remixe.remixe.repository.MatriculaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Service
public class CertificadoService {

    private static final String ALFABETO_CODIGO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter DATA_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final String BASE_URL_PADRAO = "http://localhost:5173";

    private static final Color COR_ESMERALDA = new Color(30, 58, 138);
    private static final Color COR_MENTA_BORDA = new Color(167, 139, 250);
    private static final Color COR_FUNDO_PILL = new Color(245, 243, 255);
    private static final Color COR_TEXTO_ESCURO = new Color(10, 25, 47);
    private static final Color COR_TEXTO_MEDIO = new Color(71, 85, 105);
    private static final Color COR_TEXTO_SUAVE = new Color(148, 163, 184);
    private static final Color COR_BORDA_CAIXA = new Color(226, 232, 240);
    private static final Color COR_FUNDO_CAIXA = new Color(248, 250, 252);

    @Autowired
    private CertificadoRepository certificadoRepository;

    @Autowired
    private MatriculaRepository matriculaRepository;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrlPadrao;

    private String obterBaseUrlPadrao() {
        if (frontendUrlPadrao != null && !frontendUrlPadrao.isBlank()) {
            String f = frontendUrlPadrao.trim();
            while (f.endsWith("/")) {
                f = f.substring(0, f.length() - 1);
            }
            return f;
        }
        return BASE_URL_PADRAO;
    }

    @Transactional
    public void garantirCertificadoSeElegivel(Matricula matricula) {
        if (matricula == null || matricula.getId() == null) {
            return;
        }
        if (matricula.getStatus() != StatusMatricula.CONCLUIDA || matricula.getCurso() == null) {
            return;
        }
        if (Boolean.FALSE.equals(matricula.getCurso().getEmitirCertificado())) {
            return;
        }
        if (certificadoRepository.findByMatriculaId(matricula.getId()).isPresent()) {
            return;
        }
        criarEGuardarCertificado(matricula);
    }

    @Transactional
    public CertificadoPublicoDTO emitirOuObterPorMatricula(Long matriculaId) {
        if (matriculaId == null) {
            throw new IllegalArgumentException("O identificador da matrícula é obrigatório.");
        }
        Matricula matricula = matriculaRepository.findById(matriculaId)
                .orElseThrow(() -> new IllegalArgumentException("Matrícula não encontrada com ID: " + matriculaId));

        if (matricula.getStatus() != StatusMatricula.CONCLUIDA) {
            throw new IllegalStateException("O certificado só pode ser emitido após a conclusão integral do curso.");
        }
        Curso curso = matricula.getCurso();
        if (curso == null || Boolean.FALSE.equals(curso.getEmitirCertificado())) {
            throw new IllegalStateException("Este curso não habilita emissão de certificado.");
        }

        Certificado cert = certificadoRepository.findByMatriculaId(matriculaId)
                .orElseGet(() -> criarEGuardarCertificado(matricula));
        return CertificadoPublicoDTO.fromEntity(cert);
    }

    @Transactional
    public CertificadoPublicoDTO emitirOuObterPorAlunoECurso(Long alunoId, Long cursoId) {
        if (alunoId == null || cursoId == null) {
            throw new IllegalArgumentException("Informe alunoId e cursoId ou o matriculaId.");
        }
        Matricula matricula = matriculaRepository.findByAlunoIdAndCursoId(alunoId, cursoId)
                .orElseThrow(() -> new IllegalArgumentException("Matrícula não encontrada para este aluno e curso."));
        return emitirOuObterPorMatricula(matricula.getId());
    }

    @Transactional
    public List<CertificadoPublicoDTO> listarPorAluno(Long alunoId) {
        if (alunoId == null) {
            throw new IllegalArgumentException("O identificador do aluno é obrigatório.");
        }
        List<Matricula> matriculas = matriculaRepository.findByAlunoId(alunoId);
        for (Matricula mat : matriculas) {
            garantirCertificadoSeElegivel(mat);
        }

        List<Certificado> certificados = certificadoRepository.findByAlunoIdSnapshotOrderByDataEmissaoDesc(alunoId);
        List<CertificadoPublicoDTO> resultado = new ArrayList<>();
        for (Certificado cert : certificados) {
            resultado.add(CertificadoPublicoDTO.fromEntity(cert));
        }
        return resultado;
    }

    @Transactional(readOnly = true)
    public CertificadoPublicoDTO validarPorCodigo(String codigoRaw) {
        String codigo = normalizarCodigo(codigoRaw);
        if (codigo.isEmpty()) {
            return CertificadoPublicoDTO.naoEncontrado("");
        }
        return certificadoRepository.findByCodigoValidacaoIgnoreCase(codigo)
                .map(CertificadoPublicoDTO::fromEntity)
                .orElseGet(() -> CertificadoPublicoDTO.naoEncontrado(codigo));
    }

    @Transactional
    public CertificadoPublicoDTO alterarRevogacao(String codigoRaw, boolean revogado, String motivo) {
        Certificado cert = buscarPorCodigoObrigatorio(codigoRaw);
        cert.setRevogado(revogado);
        if (revogado) {
            String motivoLimpo = motivo != null && !motivo.trim().isEmpty()
                    ? motivo.trim()
                    : "Certificado revogado pela administração da organização.";
            cert.setMotivoRevogacao(motivoLimpo);
            cert.setDataRevogacao(LocalDateTime.now());
        } else {
            cert.setMotivoRevogacao(null);
            cert.setDataRevogacao(null);
        }
        return CertificadoPublicoDTO.fromEntity(certificadoRepository.save(cert));
    }

    @Transactional(readOnly = true)
    public byte[] gerarQrCodePng(String codigoRaw, String baseUrl, int tamanhoPx) {
        Certificado cert = buscarPorCodigoObrigatorio(codigoRaw);
        String urlValidacao = montarUrlValidacao(cert.getCodigoValidacao(), baseUrl);
        int dimensao = Math.min(600, Math.max(120, tamanhoPx));

        try {
            Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
            hints.put(EncodeHintType.MARGIN, 1);

            QRCodeWriter writer = new QRCodeWriter();
            BitMatrix bitMatrix = writer.encode(urlValidacao, BarcodeFormat.QR_CODE, dimensao, dimensao, hints);
            MatrixToImageConfig config = new MatrixToImageConfig(0xFF0F172A, 0xFFFFFFFF);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", baos, config);
            return baos.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível gerar o QR Code do certificado.", e);
        }
    }

    @Transactional(readOnly = true)
    public byte[] gerarPdf(String codigoRaw, String baseUrl) {
        Certificado cert = buscarPorCodigoObrigatorio(codigoRaw);
        if (Boolean.TRUE.equals(cert.getRevogado())) {
            throw new IllegalStateException("Este certificado foi revogado e não pode ser baixado.");
        }

        String urlValidacao = montarUrlValidacao(cert.getCodigoValidacao(), baseUrl);
        byte[] qrBytes = gerarQrCodePng(cert.getCodigoValidacao(), baseUrl, 240);

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4.rotate(), 58, 58, 66, 44);
            PdfWriter writer = PdfWriter.getInstance(document, baos);
            document.open();

            float pageW = document.getPageSize().getWidth();
            float pageH = document.getPageSize().getHeight();
            desenharMolduraCertificado(writer.getDirectContentUnder(), pageW, pageH);

            Font fontPill = criarFonte(FontFactory.HELVETICA, 9.5f, Font.BOLD, COR_ESMERALDA);
            Font fontHeading = criarFonte(FontFactory.HELVETICA, 27f, Font.BOLD, COR_TEXTO_ESCURO);
            Font fontSub = criarFonte(FontFactory.HELVETICA, 12f, Font.NORMAL, COR_TEXTO_MEDIO);
            Font fontNome = criarFonte(FontFactory.HELVETICA, 24f, Font.BOLD, COR_ESMERALDA);
            Font fontBody = criarFonte(FontFactory.HELVETICA, 12.2f, Font.NORMAL, COR_TEXTO_MEDIO);
            Font fontBodyBold = criarFonte(FontFactory.HELVETICA, 12.2f, Font.BOLD, COR_TEXTO_ESCURO);
            Font fontMetaLabel = criarFonte(FontFactory.HELVETICA, 7.8f, Font.BOLD, COR_TEXTO_SUAVE);
            Font fontMetaValue = criarFonte(FontFactory.HELVETICA, 10.5f, Font.BOLD, COR_TEXTO_ESCURO);
            Font fontCodigo = criarFonte(FontFactory.COURIER, 10.5f, Font.BOLD, COR_ESMERALDA);
            Font fontRodape = criarFonte(FontFactory.HELVETICA, 8.2f, Font.NORMAL, COR_TEXTO_SUAVE);

            // Selo superior REMIXE • Organização
            PdfPTable pillTable = new PdfPTable(1);
            pillTable.setWidthPercentage(54);
            pillTable.setHorizontalAlignment(Element.ALIGN_CENTER);
            PdfPCell pillCell = new PdfPCell(new Phrase("REMIXE  \u2022  " + textoSeguro(cert.getNomeEmpresaSnapshot()).toUpperCase(), fontPill));
            pillCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            pillCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            pillCell.setBackgroundColor(COR_FUNDO_PILL);
            pillCell.setBorderColor(COR_MENTA_BORDA);
            pillCell.setBorderWidth(1.1f);
            pillCell.setPaddingTop(6f);
            pillCell.setPaddingBottom(7f);
            pillCell.setPaddingLeft(14f);
            pillCell.setPaddingRight(14f);
            pillTable.addCell(pillCell);
            pillTable.setSpacingAfter(20f);
            document.add(pillTable);

            Paragraph titulo = new Paragraph("CERTIFICADO DE CONCLUS\u00C3O", fontHeading);
            titulo.setAlignment(Element.ALIGN_CENTER);
            titulo.setSpacingAfter(12f);
            document.add(titulo);

            Paragraph subtitulo = new Paragraph("Certificamos com distin\u00E7\u00E3o que", fontSub);
            subtitulo.setAlignment(Element.ALIGN_CENTER);
            subtitulo.setSpacingAfter(8f);
            document.add(subtitulo);

            // Nome do colaborador com linha de destaque
            PdfPTable nomeBox = new PdfPTable(1);
            nomeBox.setWidthPercentage(74);
            nomeBox.setHorizontalAlignment(Element.ALIGN_CENTER);
            PdfPCell nomeCell = new PdfPCell(new Phrase(textoSeguro(cert.getNomeAlunoSnapshot()), fontNome));
            nomeCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            nomeCell.setBorder(Rectangle.BOTTOM);
            nomeCell.setBorderColorBottom(COR_BORDA_CAIXA);
            nomeCell.setBorderWidthBottom(1.6f);
            nomeCell.setPaddingBottom(8f);
            nomeBox.addCell(nomeCell);
            nomeBox.setSpacingAfter(18f);
            document.add(nomeBox);

            // Texto principal
            Phrase corpo = new Phrase();
            corpo.add(new Chunk("concluiu integralmente a trilha de capacita\u00E7\u00E3o corporativa ", fontBody));
            corpo.add(new Chunk(textoSeguro(cert.getTituloCursoSnapshot()), fontBodyBold));
            corpo.add(new Chunk(", composta por " + pluralizar(cert.getTotalAulasSnapshot(), "aula", "aulas") + " e avalia\u00E7\u00F5es de fixa\u00E7\u00E3o", fontBody));
            if (cert.getNotaFinalSnapshot() != null && cert.getNotaFinalSnapshot() > 0) {
                long notaArredondada = Math.round(cert.getNotaFinalSnapshot());
                corpo.add(new Chunk(", com aproveitamento final de ", fontBody));
                corpo.add(new Chunk(notaArredondada + "%", fontBodyBold));
            }
            corpo.add(new Chunk(", com carga hor\u00E1ria estimada de ", fontBody));
            corpo.add(new Chunk(pluralizar(cert.getCargaHorariaSnapshot(), "hora", "horas"), fontBodyBold));
            corpo.add(new Chunk(", de autoria de " + textoSeguro(cert.getNomeInstrutorSnapshot()) + ".", fontBody));

            Paragraph pCorpo = new Paragraph(corpo);
            pCorpo.setAlignment(Element.ALIGN_CENTER);
            pCorpo.setLeading(20f);
            pCorpo.setIndentationLeft(36f);
            pCorpo.setIndentationRight(36f);
            pCorpo.setSpacingAfter(34f);
            document.add(pCorpo);

            // Rodapé com metadados à esquerda e QR Code oficial à direita
            PdfPTable rodapeContainer = new PdfPTable(new float[]{3.6f, 1.15f});
            rodapeContainer.setWidthPercentage(100);
            rodapeContainer.getDefaultCell().setBorder(Rectangle.NO_BORDER);

            PdfPTable metaTable = new PdfPTable(new float[]{1f, 1.2f, 1.3f});
            metaTable.setWidthPercentage(100);
            adicionarCelulaMeta(metaTable, "DATA DE EMISS\u00C3O", cert.getDataEmissao().format(DATA_BR), fontMetaLabel, fontMetaValue);
            adicionarCelulaMeta(metaTable, "ORGANIZA\u00C7\u00C3O", textoSeguro(cert.getNomeEmpresaSnapshot()), fontMetaLabel, fontMetaValue);
            adicionarCelulaMeta(metaTable, "C\u00D3DIGO DE AUTENTICA\u00C7\u00C3O", cert.getCodigoValidacao(), fontMetaLabel, fontCodigo);

            PdfPCell metaWrapCell = new PdfPCell();
            metaWrapCell.setBorder(Rectangle.TOP);
            metaWrapCell.setBorderColorTop(COR_BORDA_CAIXA);
            metaWrapCell.setBorderWidthTop(1f);
            metaWrapCell.setPaddingTop(14f);
            metaWrapCell.setPaddingRight(16f);
            metaWrapCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
            metaWrapCell.addElement(metaTable);

            Paragraph linkInfo = new Paragraph("Autenticidade verific\u00E1vel em: " + urlValidacao, fontRodape);
            linkInfo.setSpacingBefore(12f);
            metaWrapCell.addElement(linkInfo);
            rodapeContainer.addCell(metaWrapCell);

            // Célula do QR Code
            PdfPCell qrWrapCell = new PdfPCell();
            qrWrapCell.setBackgroundColor(COR_FUNDO_CAIXA);
            qrWrapCell.setBorderColor(COR_BORDA_CAIXA);
            qrWrapCell.setBorderWidth(1f);
            qrWrapCell.setPadding(8f);
            qrWrapCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            qrWrapCell.setVerticalAlignment(Element.ALIGN_MIDDLE);

            Image qrImage = Image.getInstance(qrBytes);
            qrImage.scaleToFit(76f, 76f);
            qrImage.setAlignment(Element.ALIGN_CENTER);
            qrWrapCell.addElement(qrImage);

            Paragraph qrLegenda = new Paragraph("Escaneie para validar", fontRodape);
            qrLegenda.setAlignment(Element.ALIGN_CENTER);
            qrLegenda.setSpacingBefore(4f);
            qrWrapCell.addElement(qrLegenda);

            rodapeContainer.addCell(qrWrapCell);
            document.add(rodapeContainer);

            document.close();
            return baos.toByteArray();
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Erro ao gerar o arquivo PDF do certificado.", e);
        }
    }

    private Certificado criarEGuardarCertificado(Matricula matricula) {
        Curso curso = matricula.getCurso();
        Usuario aluno = matricula.getAluno();

        String nomeEmpresa = resolverNomeEmpresa(curso, aluno);
        String nomeInstrutor = (curso.getAutor() != null && curso.getAutor().getNome() != null)
                ? curso.getAutor().getNome()
                : "Especialista REMIXE";
        String nomeAluno = (aluno != null && aluno.getNome() != null)
                ? aluno.getNome()
                : "Colaborador REMIXE";

        int totalAulas = contarAulasVisiveis(curso);
        int cargaHoraria = (curso.getCargaHoraria() != null && curso.getCargaHoraria() > 0)
                ? curso.getCargaHoraria()
                : 1;
        Integer tentativas = matricula.getTotalTentativasQuiz() != null ? matricula.getTotalTentativasQuiz() : 0;
        Integer acertos = matricula.getTotalAcertosQuiz() != null ? matricula.getTotalAcertosQuiz() : 0;
        Double notaFinal = tentativas > 0 ? matricula.getNotaAtual() : null;
        Integer notaMinima = curso.getNotaMinimaAprovacao() != null ? curso.getNotaMinimaAprovacao() : 70;
        String criterio = "AVALIACOES".equalsIgnoreCase(curso.getCriterioConclusao())
                ? "AVALIACOES"
                : "TODAS_AULAS";

        Certificado cert = new Certificado();
        cert.setCodigoValidacao(gerarCodigoUnico());
        cert.setMatricula(matricula);
        cert.setAlunoIdSnapshot(aluno != null ? aluno.getId() : 0L);
        cert.setCursoIdSnapshot(curso.getId());
        cert.setNomeAlunoSnapshot(nomeAluno);
        cert.setTituloCursoSnapshot(curso.getTitulo());
        cert.setNomeInstrutorSnapshot(nomeInstrutor);
        cert.setNomeEmpresaSnapshot(nomeEmpresa);
        cert.setCargaHorariaSnapshot(cargaHoraria);
        cert.setTotalAulasSnapshot(totalAulas);
        cert.setNotaFinalSnapshot(notaFinal);
        cert.setTotalTentativasQuizSnapshot(tentativas);
        cert.setTotalAcertosQuizSnapshot(acertos);
        cert.setNotaMinimaSnapshot(notaMinima);
        cert.setCriterioConclusaoSnapshot(criterio);
        cert.setDataEmissao(LocalDateTime.now());
        cert.setRevogado(false);

        return certificadoRepository.save(cert);
    }

    private Certificado buscarPorCodigoObrigatorio(String codigoRaw) {
        String codigo = normalizarCodigo(codigoRaw);
        if (codigo.isEmpty()) {
            throw new IllegalArgumentException("Código de autenticação não informado.");
        }
        return certificadoRepository.findByCodigoValidacaoIgnoreCase(codigo)
                .orElseThrow(() -> new IllegalArgumentException("Certificado não encontrado para o código: " + codigo));
    }

    private String gerarCodigoUnico() {
        for (int tentativa = 0; tentativa < 10; tentativa++) {
            String codigo = "RMX-" + blocoAleatorio(4) + "-" + blocoAleatorio(4) + "-" + blocoAleatorio(4);
            if (!certificadoRepository.existsByCodigoValidacaoIgnoreCase(codigo)) {
                return codigo;
            }
        }
        throw new IllegalStateException("Não foi possível gerar um código de certificado único.");
    }

    private String blocoAleatorio(int tamanho) {
        StringBuilder sb = new StringBuilder(tamanho);
        for (int i = 0; i < tamanho; i++) {
            sb.append(ALFABETO_CODIGO.charAt(RANDOM.nextInt(ALFABETO_CODIGO.length())));
        }
        return sb.toString();
    }

    private String normalizarCodigo(String codigo) {
        return codigo == null ? "" : codigo.trim().toUpperCase();
    }

    private String resolverNomeEmpresa(Curso curso, Usuario aluno) {
        if (curso.getEmpresa() != null) {
            if (curso.getEmpresa().getNomeFantasia() != null && !curso.getEmpresa().getNomeFantasia().isBlank()) {
                return curso.getEmpresa().getNomeFantasia();
            }
            if (curso.getEmpresa().getRazaoSocial() != null && !curso.getEmpresa().getRazaoSocial().isBlank()) {
                return curso.getEmpresa().getRazaoSocial();
            }
        }
        if (aluno != null && aluno.getEmpresa() != null) {
            if (aluno.getEmpresa().getNomeFantasia() != null && !aluno.getEmpresa().getNomeFantasia().isBlank()) {
                return aluno.getEmpresa().getNomeFantasia();
            }
            if (aluno.getEmpresa().getRazaoSocial() != null && !aluno.getEmpresa().getRazaoSocial().isBlank()) {
                return aluno.getEmpresa().getRazaoSocial();
            }
        }
        return "REMIXE Educa\u00E7\u00E3o Corporativa";
    }

    private int contarAulasVisiveis(Curso curso) {
        List<RecursoEducacional> todos = curso.getRecursos() != null ? curso.getRecursos() : List.of();
        return Math.max(1, todos.size());
    }

    private String montarUrlValidacao(String codigo, String baseUrl) {
        String baseLimpa = sanitizarBaseUrl(baseUrl);
        return baseLimpa + "/validar-certificado/" + codigo;
    }

    private String sanitizarBaseUrl(String baseUrl) {
        String padrao = obterBaseUrlPadrao();
        if (baseUrl == null || baseUrl.isBlank()) {
            return padrao;
        }
        String trimmed = baseUrl.trim();
        if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
            return padrao;
        }
        if (trimmed.contains("\n") || trimmed.contains("\r") || trimmed.contains(" ")) {
            return padrao;
        }
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private void desenharMolduraCertificado(PdfContentByte canvas, float pageW, float pageH) {
        canvas.saveState();
        canvas.setColorFill(Color.WHITE);
        canvas.rectangle(0, 0, pageW, pageH);
        canvas.fill();

        canvas.setColorStroke(COR_ESMERALDA);
        canvas.setLineWidth(6f);
        canvas.rectangle(22f, 22f, pageW - 44f, pageH - 44f);
        canvas.stroke();

        canvas.setColorStroke(COR_MENTA_BORDA);
        canvas.setLineWidth(1.5f);
        canvas.rectangle(34f, 34f, pageW - 68f, pageH - 68f);
        canvas.stroke();

        try (java.io.InputStream is = getClass().getClassLoader().getResourceAsStream("remixe_logo.png")) {
            if (is != null) {
                byte[] logoBytes = is.readAllBytes();
                Image logoImg = Image.getInstance(logoBytes);
                logoImg.scaleToFit(34f, 34f);
                logoImg.setAbsolutePosition(pageW - 84f, pageH - 84f);
                com.lowagie.text.pdf.PdfGState gs = new com.lowagie.text.pdf.PdfGState();
                gs.setFillOpacity(0.35f);
                canvas.setGState(gs);
                canvas.addImage(logoImg);
            }
        } catch (Exception ignored) {
        }

        canvas.restoreState();
    }

    private Font criarFonte(String familia, float tamanho, int estilo, Color cor) {
        Font f = FontFactory.getFont(familia, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, tamanho, estilo, cor);
        return f != null ? f : new Font(Font.HELVETICA, tamanho, estilo, cor);
    }

    private void adicionarCelulaMeta(
            PdfPTable table,
            String label,
            String valor,
            Font fontLabel,
            Font fontValor
    ) {
        PdfPCell cell = new PdfPCell();
        cell.setBorder(Rectangle.NO_BORDER);
        cell.setPadding(4f);
        Paragraph pLabel = new Paragraph(label, fontLabel);
        pLabel.setAlignment(Element.ALIGN_LEFT);
        Paragraph pValor = new Paragraph(valor, fontValor);
        pValor.setAlignment(Element.ALIGN_LEFT);
        pValor.setSpacingBefore(3f);
        cell.addElement(pLabel);
        cell.addElement(pValor);
        table.addCell(cell);
    }

    private String pluralizar(Integer quantidade, String singular, String plural) {
        int qtd = quantidade != null ? quantidade : 1;
        return qtd == 1 ? (qtd + " " + singular) : (qtd + " " + plural);
    }

    private String textoSeguro(String texto) {
        if (texto == null) return "";
        return texto
                .replace('\u2014', '-')
                .replace('\u2013', '-')
                .replace('\u201C', '"')
                .replace('\u201D', '"')
                .replace('\u2018', '\'')
                .replace('\u2019', '\'')
                .replaceAll("[^\\x20-\\x7E\\xA0-\\xFF]", "")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
