package com.remixe.remixe.dto.feedback;

import com.remixe.remixe.model.enums.StatusReporteErro;
import jakarta.validation.constraints.NotNull;

public record AtualizarStatusReporteDTO(
        @NotNull(message = "O usuário gestor é obrigatório.")
        Long usuarioGestorId,

        @NotNull(message = "O status é obrigatório.")
        StatusReporteErro status,

        String observacaoGestor
) {
}
