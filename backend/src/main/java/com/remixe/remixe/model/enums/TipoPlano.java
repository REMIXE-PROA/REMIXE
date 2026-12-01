package com.remixe.remixe.model.enums;

public enum TipoPlano {

    STARTER(100, "Plano Inicial"),
    CORPORATE(1000, "Plano Corporativo"),
    BUSINESS(1000, "Plano Corporativo"),
    ENTERPRISE(10000, "Plano Ilimitado");

    private final Integer limiteUsuarios;
    private final String descricao;

    TipoPlano(Integer limiteUsuarios, String descricao) {
        this.limiteUsuarios = limiteUsuarios;
        this.descricao = descricao;
    }

    public Integer getLimiteUsuarios() {
        return limiteUsuarios;
    }

    public String getDescricao() {
        return descricao;
    }
}
