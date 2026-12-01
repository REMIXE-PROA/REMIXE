package com.remixe.remixe.dto.empresa;

import jakarta.validation.constraints.NotBlank;

public record EditarEmpresaDTO(
        @NotBlank
        String razaoSocial,
        String nomeFantasia,
        String dominio,
        String setor,
        String tamanho
) {
}
