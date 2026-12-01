package com.remixe.remixe;

import com.remixe.remixe.service.ProgressoCriacaoCursoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class ProgressoCriacaoCursoTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ProgressoCriacaoCursoService progressoService;

    @Test
    void endpointProgressoCriacaoRetornaEstadoModulosEEtapaEmTempoReal() throws Exception {
        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        String jobId = "job-test-123";

        progressoService.iniciar(jobId, "VIDEO_UPLOAD", 5, "Recebendo vídeo...");
        mockMvc.perform(get("/cursos/criacao-progresso/" + jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobId").value(jobId))
                .andExpect(jsonPath("$.totalModulos").value(5))
                .andExpect(jsonPath("$.etapa").value("INICIANDO"));

        progressoService.atualizar(jobId, 81, "GERANDO_MATERIAIS", "Gerando PDFs (3/5)", 5, 3, "Curso Teste");
        mockMvc.perform(get("/cursos/criacao-progresso/" + jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.percentual").value(81))
                .andExpect(jsonPath("$.modulosProcessados").value(3))
                .andExpect(jsonPath("$.totalModulos").value(5))
                .andExpect(jsonPath("$.tituloCurso").value("Curso Teste"));

        progressoService.concluir(jobId, 5, "Curso Teste", "Concluído!");
        mockMvc.perform(get("/cursos/criacao-progresso/" + jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.percentual").value(100))
                .andExpect(jsonPath("$.concluido").value(true));
    }
}
