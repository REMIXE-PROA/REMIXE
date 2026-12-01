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
import com.remixe.remixe.service.CursoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class FeedbackAulaTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EmpresaRepository empresaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private CursoService cursoService;

    private record Cenario(
            MockMvc mockMvc,
            Empresa empresa,
            Usuario gestor,
            Usuario aluno,
            Usuario gestorOutraEmpresa,
            Curso curso,
            RecursoEducacional aula1
    ) {
    }

    private Cenario criarCenario() {
        String suf = UUID.randomUUID().toString().substring(0, 8);

        Empresa empresa = new Empresa();
        empresa.setRazaoSocial("Empresa FB " + suf);
        empresa.setNomeFantasia("Tech FB " + suf);
        empresa.setCnpj("77" + suf);
        empresa.setDominio("fb-" + suf + ".org");
        empresa.setPlano(TipoPlano.CORPORATE);
        empresa.setLimiteUsuarios(50);
        empresa.setAtivo(true);
        empresa.setDataCadastro(LocalDateTime.now());
        empresa = empresaRepository.save(empresa);

        Empresa outraEmpresa = new Empresa();
        outraEmpresa.setRazaoSocial("Outra FB " + suf);
        outraEmpresa.setNomeFantasia("Outra " + suf);
        outraEmpresa.setCnpj("66" + suf);
        outraEmpresa.setDominio("outra-" + suf + ".org");
        outraEmpresa.setPlano(TipoPlano.CORPORATE);
        outraEmpresa.setLimiteUsuarios(20);
        outraEmpresa.setAtivo(true);
        outraEmpresa.setDataCadastro(LocalDateTime.now());
        outraEmpresa = empresaRepository.save(outraEmpresa);

        Usuario gestor = new Usuario();
        gestor.setNome("Gestora Clara");
        gestor.setEmail("gestor." + suf + "@remixe.test");
        gestor.setSenha("123456");
        gestor.setEmpresa(empresa);
        gestor.setAtivo(true);
        gestor.setDepartamento(Departamento.RH);
        gestor.setNivelAcesso(NivelAcesso.GESTOR);
        gestor = usuarioRepository.save(gestor);

        Usuario aluno = new Usuario();
        aluno.setNome("Aluno Lucas");
        aluno.setEmail("lucas." + suf + "@remixe.test");
        aluno.setSenha("123456");
        aluno.setEmpresa(empresa);
        aluno.setAtivo(true);
        aluno.setDepartamento(Departamento.TI);
        aluno.setNivelAcesso(NivelAcesso.ALUNO);
        aluno = usuarioRepository.save(aluno);

        Usuario gestorOutro = new Usuario();
        gestorOutro.setNome("Gestor Externo");
        gestorOutro.setEmail("ext." + suf + "@remixe.test");
        gestorOutro.setSenha("123456");
        gestorOutro.setEmpresa(outraEmpresa);
        gestorOutro.setAtivo(true);
        gestorOutro.setDepartamento(Departamento.TI);
        gestorOutro.setNivelAcesso(NivelAcesso.GESTOR);
        gestorOutro = usuarioRepository.save(gestorOutro);

        Curso curso = new Curso();
        curso.setTitulo("Curso Teste Qualidade " + suf);
        curso.setDescricao("Descrição do curso teste");
        curso.setCargaHoraria(4);
        curso.setEmpresa(empresa);
        curso.setAutor(gestor);
        curso.setAtivo(true);

        RecursoEducacional aula1 = new RecursoEducacional();
        aula1.setTitulo("Aula 1: Fundamentos");
        aula1.setTipo(TipoRecurso.VIDEO);
        aula1.setUrlArquivo("video-aula-1.mp4");
        aula1.setOrdem(1);
        aula1.setCurso(curso);
        curso.setRecursos(List.of(aula1));

        curso = cursoRepository.save(curso);
        RecursoEducacional aulaSalva = curso.getRecursos().get(0);

        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        return new Cenario(mockMvc, empresa, gestor, aluno, gestorOutro, curso, aulaSalva);
    }

    @Test
    void alunoAvaliaAtualizaNotaEReportaErroParaPainelDoGestor() throws Exception {
        Cenario c = criarCenario();

        // 1. Aluno envia avaliação inicial (4 estrelas)
        c.mockMvc().perform(post("/feedbacks/avaliacoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cursoId": %d,
                                  "recursoId": %d,
                                  "alunoId": %d,
                                  "nota": 4,
                                  "comentario": "Boa explicação, só faltou um exemplo."
                                }
                                """.formatted(c.curso().getId(), c.aula1().getId(), c.aluno().getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nota").value(4));

        // 2. Aluno atualiza a própria avaliação da mesma aula para 5 estrelas (sem duplicar)
        c.mockMvc().perform(post("/feedbacks/avaliacoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cursoId": %d,
                                  "recursoId": %d,
                                  "alunoId": %d,
                                  "nota": 5,
                                  "comentario": "Excelente após revisão!"
                                }
                                """.formatted(c.curso().getId(), c.aula1().getId(), c.aluno().getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nota").value(5))
                .andExpect(jsonPath("$.comentario").value("Excelente após revisão!"));

        // 3. Aluno reporta erro de questão confusa capturando o enunciado
        MvcResult repResult = c.mockMvc().perform(post("/feedbacks/reportes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cursoId": %d,
                                  "recursoId": %d,
                                  "alunoId": %d,
                                  "categoria": "QUESTAO_CONFUSA",
                                  "abaOrigem": "fixacao",
                                  "enunciadoQuestao": "Qual afirmação sobre compilação está correta?",
                                  "descricao": "As alternativas A e B dizem praticamente a mesma coisa."
                                }
                                """.formatted(c.curso().getId(), c.aula1().getId(), c.aluno().getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ABERTO"))
                .andExpect(jsonPath("$.categoria").value("QUESTAO_CONFUSA"))
                .andReturn();

        String jsonRep = repResult.getResponse().getContentAsString();
        long reporteId = Long.parseLong(jsonRep.replaceAll(".*\"id\"\\s*:\\s*(\\d+).*", "$1"));

        // 4. Gestor consulta painel e vê avaliação + reporte aberto
        c.mockMvc().perform(get("/feedbacks/gestor")
                        .param("usuarioId", String.valueOf(c.gestor().getId()))
                        .param("empresaId", String.valueOf(c.empresa().getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resumo.totalAvaliacoes").value(1))
                .andExpect(jsonPath("$.resumo.mediaGeral").value(5.0))
                .andExpect(jsonPath("$.resumo.reportesAbertos").value(1))
                .andExpect(jsonPath("$.reportes[0].id").value(reporteId))
                .andExpect(jsonPath("$.reportes[0].abaOrigem").value("fixacao"));

        // 5. Gestor marca reporte como resolvido com observação
        c.mockMvc().perform(patch("/feedbacks/reportes/{id}/status", reporteId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "usuarioGestorId": %d,
                                  "status": "RESOLVIDO",
                                  "observacaoGestor": "Questão ajustada no banco de perguntas."
                                }
                                """.formatted(c.gestor().getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVIDO"))
                .andExpect(jsonPath("$.resolvidoPorNome").value("Gestora Clara"));

        // 6. Aluno consulta os próprios feedbacks no curso e vê o retorno do gestor
        c.mockMvc().perform(get("/feedbacks/curso/{cursoId}/aluno/{alunoId}",
                        c.curso().getId(), c.aluno().getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avaliacoes.length()").value(1))
                .andExpect(jsonPath("$.meusReportes[0].status").value("RESOLVIDO"))
                .andExpect(jsonPath("$.meusReportes[0].observacaoGestor").value("Questão ajustada no banco de perguntas."));

        // 7. Excluir curso limpa avaliações/reportes vinculados sem erro de FK
        cursoService.excluir(c.curso().getId());
    }

    @Test
    void deveBloquearAlunoOuGestorExternoEValidarNota() throws Exception {
        Cenario c = criarCenario();

        c.mockMvc().perform(get("/feedbacks/gestor")
                        .param("usuarioId", String.valueOf(c.aluno().getId())))
                .andExpect(status().isForbidden());

        MvcResult repResult = c.mockMvc().perform(post("/feedbacks/reportes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cursoId": %d,
                                  "recursoId": %d,
                                  "alunoId": %d,
                                  "categoria": "PDF_QUEBRADO",
                                  "abaOrigem": "organizacao",
                                  "descricao": "Slide 2 não carrega"
                                }
                                """.formatted(c.curso().getId(), c.aula1().getId(), c.aluno().getId())))
                .andExpect(status().isCreated())
                .andReturn();

        long reporteId = Long.parseLong(
                repResult.getResponse().getContentAsString().replaceAll(".*\"id\"\\s*:\\s*(\\d+).*", "$1")
        );

        // Gestor de outra empresa não pode resolver reporte desta empresa
        c.mockMvc().perform(patch("/feedbacks/reportes/{id}/status", reporteId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "usuarioGestorId": %d,
                                  "status": "RESOLVIDO"
                                }
                                """.formatted(c.gestorOutraEmpresa().getId())))
                .andExpect(status().isForbidden());

        // Nota fora do intervalo 1..5 é rejeitada
        c.mockMvc().perform(post("/feedbacks/avaliacoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "cursoId": %d,
                                  "recursoId": %d,
                                  "alunoId": %d,
                                  "nota": 0
                                }
                                """.formatted(c.curso().getId(), c.aula1().getId(), c.aluno().getId())))
                .andExpect(status().isBadRequest());
    }
}
