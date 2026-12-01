package com.remixe.remixe;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class ArquivoDownloadTests {

    @TempDir
    static Path tempRoot;

    static Path pastaOutputPermitida;
    static Path arquivoVideoGrande;
    static Path arquivoUploadPdf;
    static Path arquivoJsonBloqueado;
    static Path arquivoSegredoExterno;

    private static byte[] bytesVideoGrande;

    @Autowired
    private WebApplicationContext context;

    @DynamicPropertySource
    static void configurarOutputDir(DynamicPropertyRegistry registry) {
        pastaOutputPermitida = tempRoot.resolve("media-output");
        registry.add("shorts-generator.output-dir", () -> pastaOutputPermitida.toAbsolutePath().toString());
    }

    @BeforeAll
    static void prepararArquivos() throws IOException {
        pastaOutputPermitida = tempRoot.resolve("media-output");
        Path pastaUploads = pastaOutputPermitida.resolve("uploads");
        Files.createDirectories(pastaUploads);

        // 1.5 MB de conteúdo determinístico para validar chunks de 1 MB e seek
        int totalBytes = 1536 * 1024;
        bytesVideoGrande = new byte[totalBytes];
        for (int i = 0; i < totalBytes; i++) {
            bytesVideoGrande[i] = (byte) (i % 251);
        }

        arquivoVideoGrande = pastaOutputPermitida.resolve("aula_demo.mp4");
        Files.write(arquivoVideoGrande, bytesVideoGrande);

        arquivoUploadPdf = pastaUploads.resolve("material_aula.pdf");
        Files.writeString(arquivoUploadPdf, "%PDF-1.4\n%fake-pdf", StandardCharsets.UTF_8);

        arquivoJsonBloqueado = pastaOutputPermitida.resolve("sync_curso_1.json");
        Files.writeString(arquivoJsonBloqueado, "{\"secreto\":true}", StandardCharsets.UTF_8);

        // Arquivo sensível fora de media-output (mesmo diretório pai)
        arquivoSegredoExterno = tempRoot.resolve("segredo_servidor.properties");
        Files.writeString(arquivoSegredoExterno, "db.password=123456", StandardCharsets.UTF_8);
    }

    @Test
    void deveFazerStreamingPartialContent206EValidarRanges() throws Exception {
        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();

        // 1. Sem Range -> 200 OK com Accept-Ranges: bytes e arquivo completo
        MvcResult fullRes = mockMvc.perform(get("/download").param("arquivo", "aula_demo.mp4"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "video/mp4"))
                .andExpect(header().string(HttpHeaders.CONTENT_LENGTH, String.valueOf(bytesVideoGrande.length)))
                .andReturn();
        assertArrayEquals(bytesVideoGrande, fullRes.getResponse().getContentAsByteArray());

        // 2. Range aberto (bytes=0-) -> limitado a 1 MB (1048576 bytes) com status 206
        int umMega = 1024 * 1024;
        MvcResult chunk1Res = mockMvc.perform(get("/download")
                        .param("arquivo", arquivoVideoGrande.toAbsolutePath().toString())
                        .header(HttpHeaders.RANGE, "bytes=0-"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE,
                        "bytes 0-" + (umMega - 1) + "/" + bytesVideoGrande.length))
                .andExpect(header().string(HttpHeaders.CONTENT_LENGTH, String.valueOf(umMega)))
                .andReturn();
        assertArrayEquals(
                Arrays.copyOfRange(bytesVideoGrande, 0, umMega),
                chunk1Res.getResponse().getContentAsByteArray()
        );

        // 3. Seek para trecho posterior (tempoIni) -> bytes=1048576-
        int restante = bytesVideoGrande.length - umMega;
        MvcResult seekRes = mockMvc.perform(get("/download")
                        .param("arquivo", "aula_demo.mp4")
                        .header(HttpHeaders.RANGE, "bytes=" + umMega + "-"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE,
                        "bytes " + umMega + "-" + (bytesVideoGrande.length - 1) + "/" + bytesVideoGrande.length))
                .andExpect(header().string(HttpHeaders.CONTENT_LENGTH, String.valueOf(restante)))
                .andReturn();
        assertArrayEquals(
                Arrays.copyOfRange(bytesVideoGrande, umMega, bytesVideoGrande.length),
                seekRes.getResponse().getContentAsByteArray()
        );

        // 4. Range específico pequeno -> bytes=100-199 (100 bytes)
        MvcResult sliceRes = mockMvc.perform(get("/download")
                        .param("arquivo", "aula_demo.mp4")
                        .header(HttpHeaders.RANGE, "bytes=100-199"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE,
                        "bytes 100-199/" + bytesVideoGrande.length))
                .andExpect(header().string(HttpHeaders.CONTENT_LENGTH, "100"))
                .andReturn();
        assertArrayEquals(
                Arrays.copyOfRange(bytesVideoGrande, 100, 200),
                sliceRes.getResponse().getContentAsByteArray()
        );

        // 5. Range fora dos limites -> 416 Range Not Satisfiable
        mockMvc.perform(get("/download")
                        .param("arquivo", "aula_demo.mp4")
                        .header(HttpHeaders.RANGE, "bytes=99999999-"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes */" + bytesVideoGrande.length));

        // 6. Caminho relativo dentro de uploads/ também funciona
        mockMvc.perform(get("/download").param("arquivo", "material_aula.pdf"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "application/pdf"));
    }

    @Test
    void deveBloquearPathTraversalEArquivosForaDeEscopo() throws Exception {
        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();

        // 1. Path traversal relativo (../)
        mockMvc.perform(get("/download").param("arquivo", "../segredo_servidor.properties"))
                .andExpect(status().isForbidden());

        // 2. Traversal vindo de subpasta (uploads/../../)
        mockMvc.perform(get("/download").param("arquivo", "uploads/../../segredo_servidor.properties"))
                .andExpect(status().isForbidden());

        // 3. Caminho absoluto fora de outputDir
        mockMvc.perform(get("/download").param("arquivo", arquivoSegredoExterno.toAbsolutePath().toString()))
                .andExpect(status().isForbidden());

        // 4. Extensão bloqueada (.json interno) mesmo dentro de outputDir
        mockMvc.perform(get("/download").param("arquivo", "sync_curso_1.json"))
                .andExpect(status().isForbidden());

        // 5. Caminho em branco ou com byte nulo
        mockMvc.perform(get("/download").param("arquivo", "   "))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/download").param("arquivo", "aula_demo.mp4\0.txt"))
                .andExpect(status().isForbidden());

        // 6. Arquivo inexistente dentro de outputDir -> 404 (sem vazar fora)
        mockMvc.perform(get("/download").param("arquivo", "nao_existe.mp4"))
                .andExpect(status().isNotFound());

        assertEquals(true, Files.exists(arquivoSegredoExterno));
    }
}
