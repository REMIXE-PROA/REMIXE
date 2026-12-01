package com.remixe.remixe.dto.empresa;

import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.TipoPlano;

public record CriarEmpresaDTO(
        String razaoSocial,
        String nomeFantasia,
        String dominio,
        String cnpj,
        String setor,
        String tamanho,
        TipoPlano plano,
        String nomeResponsavel,
        String cargo,
        String email,
        String telefone,
        String cpf,
        Departamento departamento,
        String senha
) {
}
