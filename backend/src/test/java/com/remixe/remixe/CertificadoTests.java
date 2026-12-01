package com.remixe.remixe;

import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;
import com.remixe.remixe.model.enums.TipoPlano;
import com.remixe.remixe.model.enums.TipoRecurso;
import com.remixe.remixe.repository.CursoRepository;
import com.remixe.remixe.repository.EmpresaRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class CertificadoTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EmpresaRepository empresaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CursoRepository cursoRepository;

    private record Cenario(MockMvc mockMvc, Usuario aluno, Curso curso, RecursoEducacional aula1) {
    }

    private Cenario criarCenario(boolean emitirCertificado) {
        String sufixo = UUID.randomUUID().toString().substring(0, 8);

        Empresa empresa = new Empresa();
        empresa.setRazaoSocial("Empresa Cert " + sufixo);
        empresa.setNomeFantasia("Tech QA " + sufixo);
        empresa.setCnpj("88" + sufixo);
        empresa.setDominio(sufixo + ".org");
        empresa.setPlano(TipoPlano.CORPORATE);
        empresa.setLimiteUsuarios(100);
        empresa.setAtivo(true);
        empresa.setDataCadastro(LocalDateTime.now());
        empresa = empresaRepository.save(empresa);

        Usuario instrutor = new Usuario();
        instrutor.setNome("Prof. Ana Silva");
        instrutor.setEmail("prof." + sufixo + "@remixe.test");
        instrutor.setSenha("123456");
        instrutor.setEmpresa(empresa);
        instrutor.setAtivo(true);
        instrutor.setDepartamento(Departamento.TI);
        instrutor.setNivelAcesso(NivelAcesso.GESTOR);
        instrutor = usuarioRepository.save(instrutor);

        Usuario aluno = new Usuario();
        aluno.setNome("João Colaborador");
        aluno.setEmail("joao." + sufixo + "@remixe.test");
        aluno.setSenha("segredo123");
        aluno.setEmpresa(empresa);
        aluno.setAtivo(true);
        aluno.setDepartamento(Departamento.TI);
        aluno.setNivelAcesso(NivelAcesso.ALUNO);
        aluno = usuarioRepository.save(aluno);

        Curso curso = new Curso();
        curso.setTitulo("Arquitetura Limpa e Segurança");
        curso.setCargaHoraria(4);
        curso.setEmpresa(empresa);
        curso.setAutor(instrutor);
        curso.setAtivo(true);
        curso.setEmitirCertificado(emitirCertificado);
        curso.setVisibilidade(new ArrayList<>(List.of(Departamento.TI)));
        curso.setCriterioConclusao("TODAS_AULAS");
        curso.setRecursos(new ArrayList<>());

        RecursoEducacional aula1 = new RecursoEducacional();
        aula1.setTitulo("Princípios SOLID");
        aula1.setNomeModulo("Módulo 1: Aulas do Curso");
        aula1.setTipo(TipoRecurso.VIDEO);
        aula1.setOrdem(1);
        aula1.setCurso(curso);
        curso.getRecursos().add(aula1);
        curso = cursoRepository.save(curso);

        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        return new Cenario(mockMvc, aluno, curso, curso.getRecursos().get(0));
    }

    private long matricular(MockMvc mockMvc, Long alunoId, Long cursoId) throws Exception {
        MvcResult result = mockMvc.perform(post("/matriculas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"alunoId\":" + alunoId + ",\"cursoId\":" + cursoId + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        int idx = json.indexOf("\"id\":") + 5;
        int end = idx;
        while (end < json.length() && Character.isDigit(json.charAt(end))) end++;
        return Long.parseLong(json.substring(idx, end));
    }

    private String extrairCampoString(String json, String campo) {
        String marker = "\"" + campo + "\":\"";
        int idx = json.indexOf(marker);
        assertTrue(idx >= 0, "Campo não encontrado no JSON: " + campo);
        int start = idx + marker.length();
        int end = json.indexOf("\"", start);
        return json.substring(start, end);
    }

    @Test
    void deveEmitirValidarGerarQrPdfERevogarCertificado() throws Exception {
        Cenario c = criarCenario(true);
        long matId = matricular(c.mockMvc(), c.aluno().getId(), c.curso().getId());

        // Antes de concluir, tentativa de emitir deve retornar 403
        c.mockMvc().perform(get("/certificados/matricula/" + matId))
                .andExpect(status().isForbidden());

        // Conclui a aula única via quiz -> auto-emite certificado
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONCLUIDA"));

        MvcResult certRes = c.mockMvc().perform(get("/certificados/matricula/" + matId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(true))
                .andExpect(jsonPath("$.statusValidacao").value("VALIDO"))
                .andExpect(jsonPath("$.nomeAluno").value("João Colaborador"))
                .andExpect(jsonPath("$.nomeAutor").value("Prof. Ana Silva"))
                .andExpect(jsonPath("$.tituloCurso").value("Arquitetura Limpa e Segurança"))
                .andExpect(jsonPath("$.cargaHoraria").value(4))
                .andExpect(jsonPath("$.notaFinal").value(100.0))
                .andExpect(jsonPath("$.totalTentativasQuiz").value(1))
                .andExpect(jsonPath("$.totalAcertosQuiz").value(1))
                .andExpect(jsonPath("$.criterioConclusao").value("TODAS_AULAS"))
                .andReturn();

        String jsonCert = certRes.getResponse().getContentAsString(StandardCharsets.UTF_8);
        String codigo = extrairCampoString(jsonCert, "codigoValidacao");
        assertTrue(codigo.startsWith("RMX-"), "Código deve começar com RMX-: " + codigo);

        // Idempotência: segunda chamada retorna exatamente o mesmo código
        c.mockMvc().perform(post("/certificados/emitir")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"alunoId\":" + c.aluno().getId() + ",\"cursoId\":" + c.curso().getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.codigoValidacao").value(codigo));

        // Validação pública sem PII sensível
        MvcResult valRes = c.mockMvc().perform(get("/certificados/validar/" + codigo.toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(true))
                .andExpect(jsonPath("$.codigoValidacao").value(codigo))
                .andReturn();
        String valJson = valRes.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertFalse(valJson.contains("segredo123"));
        assertFalse(valJson.contains("@remixe.test"));

        // Código inexistente retorna 404 com NAO_ENCONTRADO
        c.mockMvc().perform(get("/certificados/validar/RMX-0000-0000-0000"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.valido").value(false))
                .andExpect(jsonPath("$.statusValidacao").value("NAO_ENCONTRADO"));

        // Endpoint QR Code PNG válido
        MvcResult qrRes = c.mockMvc().perform(get("/certificados/" + codigo + "/qrcode")
                        .param("baseUrl", "https://portal.remixe.com.br"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andReturn();
        byte[] png = qrRes.getResponse().getContentAsByteArray();
        assertTrue(png.length > 200);
        assertEquals((byte) 0x89, png[0]);
        assertEquals((byte) 'P', png[1]);
        assertEquals((byte) 'N', png[2]);
        assertEquals((byte) 'G', png[3]);

        // Endpoint PDF oficial válido
        MvcResult pdfRes = c.mockMvc().perform(get("/certificados/" + codigo + "/pdf")
                        .param("baseUrl", "https://portal.remixe.com.br"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString(codigo + ".pdf")))
                .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertTrue(pdfBytes.length > 1500, "PDF deve possuir conteúdo completo");
        String pdfHeader = new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII);
        assertEquals("%PDF-", pdfHeader);

        // Revogação bloqueia validação e PDF; reativação restaura
        c.mockMvc().perform(patch("/certificados/" + codigo + "/revogar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Emitido para teste de auditoria\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(false))
                .andExpect(jsonPath("$.statusValidacao").value("REVOGADO"));

        c.mockMvc().perform(get("/certificados/validar/" + codigo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(false))
                .andExpect(jsonPath("$.statusValidacao").value("REVOGADO"));

        c.mockMvc().perform(get("/certificados/" + codigo + "/pdf"))
                .andExpect(status().isForbidden());

        c.mockMvc().perform(patch("/certificados/" + codigo + "/reativar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valido").value(true))
                .andExpect(jsonPath("$.statusValidacao").value("VALIDO"));
    }

    @Test
    void deveRecusarEmissaoQuandoCursoDesabilitaCertificado() throws Exception {
        Cenario c = criarCenario(false);
        long matId = matricular(c.mockMvc(), c.aluno().getId(), c.curso().getId());

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONCLUIDA"));

        c.mockMvc().perform(get("/certificados/matricula/" + matId))
                .andExpect(status().isForbidden());

        c.mockMvc().perform(get("/certificados/aluno/" + c.aluno().getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
