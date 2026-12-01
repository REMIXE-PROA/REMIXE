package com.remixe.remixe;

import com.remixe.remixe.dto.curso.GerarShortsYoutubeDTO;
import com.remixe.remixe.dto.curso.PublicarCursoVideoDTO;
import com.remixe.remixe.model.Curso;
import com.remixe.remixe.model.RecursoEducacional;
import com.remixe.remixe.model.enums.TipoRecurso;
import com.remixe.remixe.service.YoutubeShortsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class RemixeApplicationTests {

    @Autowired
    private YoutubeShortsService youtubeShortsService;

    @Test
    void contextLoads() {
    }

    @Test
    @Transactional
    void testImportarShortsDeJsonLocal() {
        File jsonFile = new File("C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator/output/result.json");
        if (jsonFile.exists()) {
            GerarShortsYoutubeDTO dto = new GerarShortsYoutubeDTO(
                    jsonFile.getAbsolutePath(),
                    5,
                    "pt",
                    true
            );

            List<RecursoEducacional> recursos = youtubeShortsService.gerarESalvarShorts(1L, dto);
            assertNotNull(recursos);
            assertFalse(recursos.isEmpty());

            for (RecursoEducacional r : recursos) {
                assertNotNull(r.getUrlArquivo());
                assertTrue(r.getTipo() == TipoRecurso.SHORTS || r.getTipo() == TipoRecurso.VIDEO);
                System.out.println("Recurso Criado no Banco: [" + r.getTipo() + "] " + r.getTitulo() + " -> " + r.getUrlArquivo());
            }
        }
    }

    @Test
    @Transactional
    void testPublicarCursoPorVideo() {
        File jsonFile = new File("C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator/output/result.json");
        if (jsonFile.exists()) {
            PublicarCursoVideoDTO dto = new PublicarCursoVideoDTO(
                    jsonFile.getAbsolutePath(),
                    1L,
                    null,
                    5
            );

            Curso cursoCriado = youtubeShortsService.publicarCursoPorVideo(dto);
            assertNotNull(cursoCriado);
            assertNotNull(cursoCriado.getId());
            assertNotNull(cursoCriado.getRecursos());
            assertFalse(cursoCriado.getRecursos().isEmpty());

            System.out.println("=== CURSO PUBLICADO PELA IA ===");
            System.out.println("ID do Curso: " + cursoCriado.getId());
            System.out.println("Título: " + cursoCriado.getTitulo());
            System.out.println("Empresa: " + cursoCriado.getEmpresa().getRazaoSocial());
            System.out.println("Autor: " + cursoCriado.getAutor().getNome());
            System.out.println("Aulas geradas automaticamente: " + cursoCriado.getRecursos().size());
            for (RecursoEducacional r : cursoCriado.getRecursos()) {
                System.out.println("  Aula #" + r.getOrdem() + " (" + r.getTipo() + "): " + r.getTitulo() + " -> " + r.getUrlArquivo());
            }
        }
    }
}
