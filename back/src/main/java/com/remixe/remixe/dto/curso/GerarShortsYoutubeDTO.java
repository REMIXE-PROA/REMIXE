package com.remixe.remixe.dto.curso;

import jakarta.validation.constraints.NotBlank;

public record GerarShortsYoutubeDTO(
        @NotBlank(message = "O link do YouTube ou caminho do vídeo/JSON é obrigatório.")
        String youtubeUrl,

        Integer numClips,

        String language,

        Boolean incluirVideoCompleto
) {
}
