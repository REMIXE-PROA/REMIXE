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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@Transactional
class QuizRegrasConclusaoTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EmpresaRepository empresaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CursoRepository cursoRepository;

    private record CenarioTeste(MockMvc mockMvc, Usuario aluno, Curso curso, RecursoEducacional aula1, RecursoEducacional aula2) {
    }

    private CenarioTeste criarCenario(String criterioConclusao, int notaMinima, int tentativasQuiz) {
        String sufixo = UUID.randomUUID().toString().substring(0, 8);

        Empresa empresa = new Empresa();
        empresa.setRazaoSocial("Remixe QA " + sufixo);
        empresa.setNomeFantasia("Remixe QA");
        empresa.setCnpj("99" + sufixo);
        empresa.setDominio(sufixo + ".test");
        empresa.setPlano(TipoPlano.CORPORATE);
        empresa.setLimiteUsuarios(100);
        empresa.setAtivo(true);
        empresa.setDataCadastro(LocalDateTime.now());
        empresa = empresaRepository.save(empresa);

        Usuario instrutor = new Usuario();
        instrutor.setNome("Instrutor QA");
        instrutor.setEmail("inst." + sufixo + "@remixe.test");
        instrutor.setSenha("123456");
        instrutor.setEmpresa(empresa);
        instrutor.setAtivo(true);
        instrutor.setDepartamento(Departamento.TI);
        instrutor.setNivelAcesso(NivelAcesso.GESTOR);
        instrutor = usuarioRepository.save(instrutor);

        Usuario aluno = new Usuario();
        aluno.setNome("Aluno QA");
        aluno.setEmail("aluno." + sufixo + "@remixe.test");
        aluno.setSenha("123456");
        aluno.setEmpresa(empresa);
        aluno.setAtivo(true);
        aluno.setDepartamento(Departamento.TI);
        aluno.setNivelAcesso(NivelAcesso.ALUNO);
        aluno = usuarioRepository.save(aluno);

        Curso curso = new Curso();
        curso.setTitulo("Curso Regras Quiz " + sufixo);
        curso.setCargaHoraria(2);
        curso.setEmpresa(empresa);
        curso.setAutor(instrutor);
        curso.setAtivo(true);
        curso.setVisibilidade(new ArrayList<>(List.of(Departamento.TI)));
        curso.setCriterioConclusao(criterioConclusao);
        curso.setNotaMinimaAprovacao(notaMinima);
        curso.setTentativasQuiz(tentativasQuiz);
        curso.setRecursos(new ArrayList<>());

        RecursoEducacional aula1 = new RecursoEducacional();
        aula1.setTitulo("Aula 1");
        aula1.setNomeModulo("Módulo 1: Aulas do Curso");
        aula1.setTipo(TipoRecurso.VIDEO);
        aula1.setOrdem(1);
        aula1.setCurso(curso);

        RecursoEducacional aula2 = new RecursoEducacional();
        aula2.setTitulo("Aula 2");
        aula2.setNomeModulo("Módulo 1: Aulas do Curso");
        aula2.setTipo(TipoRecurso.VIDEO);
        aula2.setOrdem(2);
        aula2.setCurso(curso);

        curso.getRecursos().add(aula1);
        curso.getRecursos().add(aula2);
        curso = cursoRepository.save(curso);

        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        return new CenarioTeste(
                mockMvc,
                aluno,
                curso,
                curso.getRecursos().get(0),
                curso.getRecursos().get(1)
        );
    }

    private long matricularAluno(MockMvc mockMvc, Long alunoId, Long cursoId) throws Exception {
        MvcResult result = mockMvc.perform(post("/matriculas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"alunoId\":" + alunoId + ",\"cursoId\":" + cursoId + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        String marker = "\"id\":";
        int idx = json.indexOf(marker) + marker.length();
        int end = idx;
        while (end < json.length() && Character.isDigit(json.charAt(end))) {
            end++;
        }
        return Long.parseLong(json.substring(idx, end));
    }

    @Test
    void deveRespeitarTentativasQuizBloqueioEDesbloqueioECriterioAvaliacoes() throws Exception {
        CenarioTeste c = criarCenario("AVALIACOES", 70, 2);
        long matId = matricularAluno(c.mockMvc(), c.aluno().getId(), c.curso().getId());

        // 1º erro na Aula 1 -> NÃO bloqueia ainda (1/2)
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressoAulas[0].errosConsecutivos").value(1))
                .andExpect(jsonPath("$.progressoAulas[0].bloqueadoRevisao").value(false));

        // 2º erro na Aula 1 -> atinge tentativasQuiz=2 -> bloqueia no banco
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressoAulas[0].errosConsecutivos").value(2))
                .andExpect(jsonPath("$.progressoAulas[0].bloqueadoRevisao").value(true))
                .andExpect(jsonPath("$.notaAtual").value(0.0));

        // Tentativa direta enquanto bloqueada deve ser recusada (403)
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":true}"))
                .andExpect(status().isForbidden());

        // Desbloquear revisão da Aula 1 -> limpa bloqueio e contador de erros
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/desbloquear")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressoAulas[0].errosConsecutivos").value(0))
                .andExpect(jsonPath("$.progressoAulas[0].bloqueadoRevisao").value(false));

        // Acerto Aula 1 (1/3 = 33.3%) e Acerto Aula 2 (2/4 = 50.0% < 70%) -> todas aulas feitas, mas fica EM_ANDAMENTO (99%)
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notaAtual").value(33.3))
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula2().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notaAtual").value(50.0))
                .andExpect(jsonPath("$.progresso").value(99.0))
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));

        // Praticando Fixação extra na Aula 2 até bater >= 70% (3/5=60%, 4/6=66.7%, 5/7=71.4%)
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula2().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula2().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula2().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notaAtual").value(71.4))
                .andExpect(jsonPath("$.progresso").value(100.0))
                .andExpect(jsonPath("$.status").value("CONCLUIDA"));
    }

    @Test
    void deveConcluirComTodasAulasMesmoComNotaAbaixoDaMinima() throws Exception {
        CenarioTeste c = criarCenario("TODAS_AULAS", 80, 2);
        long matId = matricularAluno(c.mockMvc(), c.aluno().getId(), c.curso().getId());

        // 1 erro na Aula 1, depois acerta Aula 1 e Aula 2 -> nota 2/3 = 66.7% (<80), mas TODAS_AULAS conclui
        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":false}"))
                .andExpect(status().isOk());

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula1().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EM_ANDAMENTO"));

        c.mockMvc().perform(post("/matriculas/" + matId + "/quiz/tentativa")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recursoId\":" + c.aula2().getId() + ",\"acertou\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notaAtual").value(66.7))
                .andExpect(jsonPath("$.progresso").value(100.0))
                .andExpect(jsonPath("$.status").value("CONCLUIDA"));
    }

    @Test
    void deveSalvarERespeitarConfiguracaoDeTempoDeVideoPorAula() throws Exception {
        CenarioTeste c = criarCenario("TODAS_AULAS", 70, 3);
        long matId = matricularAluno(c.mockMvc(), c.aluno().getId(), c.curso().getId());

        // Curso com salvarProgressoAutomaticamente ativo (padrão) grava tempoVideoSegundos
        c.mockMvc().perform(patch("/matriculas/" + matId + "/aulas/" + c.aula1().getId() + "/tempo")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tempoSegundos\":47.56}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressoAulas[0].tempoVideoSegundos").value(47.6));

        // Quando gestor desabilita salvarProgressoAutomaticamente, ignora atualização de tempo
        c.curso().setSalvarProgressoAutomaticamente(false);
        cursoRepository.save(c.curso());

        c.mockMvc().perform(patch("/matriculas/" + matId + "/aulas/" + c.aula1().getId() + "/tempo")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tempoSegundos\":99.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressoAulas[0].tempoVideoSegundos").value(47.6));
    }
}
