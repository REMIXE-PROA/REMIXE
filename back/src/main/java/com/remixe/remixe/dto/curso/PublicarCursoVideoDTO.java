package com.remixe.remixe.dto.curso;

import com.remixe.remixe.model.enums.Departamento;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record PublicarCursoVideoDTO(
        @NotBlank(message = "O link do YouTube ou caminho do vídeo/JSON é obrigatório.")
        String youtubeUrl,

        @NotNull(message = "O ID do autor (dono do curso) é obrigatório.")
        Long autorId,

        List<Departamento> visibilidade,

        Integer numClips
) {
}
