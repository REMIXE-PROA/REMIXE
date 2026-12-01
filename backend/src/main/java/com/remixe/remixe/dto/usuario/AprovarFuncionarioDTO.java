package com.remixe.remixe.dto.usuario;

import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;

public record AprovarFuncionarioDTO(
        Departamento departamento,
        NivelAcesso nivelAcesso,
        String cargo,
        String matricula
) {
}
