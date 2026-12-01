package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Embeddable
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DadosQuiz {

    @JsonAlias("comando")
    @Column(columnDefinition = "TEXT")
    private String enunciado;

    @JsonAlias("alternativa1")
    @Column(name = "alternativa_a")
    private String alternativaA;

    @JsonAlias("alternativa2")
    @Column(name = "alternativa_b")
    private String alternativaB;

    @JsonAlias("alternativa3")
    @Column(name = "alternativa_c")
    private String alternativaC;

    @JsonAlias("alternativa4")
    @Column(name = "alternativa_d")
    private String alternativaD;

    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(name = "resposta_correta")
    private Integer respostaCorreta;

    public boolean verificarResposta(Integer indiceEscolhido) {
        if (this.respostaCorreta == null || indiceEscolhido == null) {
            return false;
        }
        return this.respostaCorreta.equals(indiceEscolhido);
    }

    public String getComando() {
        return this.enunciado;
    }

    public String getAlternativa1() {
        return this.alternativaA;
    }

    public String getAlternativa2() {
        return this.alternativaB;
    }

    public String getAlternativa3() {
        return this.alternativaC;
    }

    public String getAlternativa4() {
        return this.alternativaD;
    }
}
