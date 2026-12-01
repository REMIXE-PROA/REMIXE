package com.remixe.remixe.dto.matricula;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record RegistrarProgressoDTO(
        @NotNull(message = "O percentual de progresso é obrigatório.")
        @Min(value = 0, message = "O progresso mínimo é 0.")
        @Max(value = 100, message = "O progresso máximo é 100.")
        Double percentual
) {
}
