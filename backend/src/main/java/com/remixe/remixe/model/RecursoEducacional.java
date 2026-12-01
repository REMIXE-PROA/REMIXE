package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.remixe.remixe.dto.curso.AtualizarRecursoDTO;
import com.remixe.remixe.model.enums.TipoRecurso;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "tb_recurso_educacional")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RecursoEducacional {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String titulo;

    private String nomeModulo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoRecurso tipo;

    private String urlArquivo;

    private String urlVideoOriginal;

    private Double tempoInicio;

    private Double tempoFim;

    private String urlSlides;

    private String urlAudioResumo;

    private String urlPdfResumo;

    private String urlPdfTranscricao;

    @Column(columnDefinition = "TEXT")
    private String conteudoTexto;

    @Column(columnDefinition = "TEXT")
    private String resumoAula;

    @Column(columnDefinition = "TEXT")
    private String topicosSlides;

    @Column(columnDefinition = "TEXT")
    private String transcricaoCompleta;

    @Embedded
    private DadosQuiz quiz;

    private Integer ordem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "curso_id", nullable = false)
    @JsonIgnore
    private Curso curso;

    public void atualizarConteudo(AtualizarRecursoDTO dados) {
        if (dados.titulo() != null && !dados.titulo().isBlank()) {
            this.titulo = dados.titulo().trim();
        }
        if (dados.nomeModulo() != null) {
            this.nomeModulo = dados.nomeModulo();
        }
        if (dados.tipo() != null) {
            this.tipo = dados.tipo();
        }
        if (dados.urlArquivo() != null && !dados.urlArquivo().isBlank()) {
            this.urlArquivo = dados.urlArquivo();
        }
        if (dados.conteudoTexto() != null) {
            this.conteudoTexto = dados.conteudoTexto();
        }
        if (dados.resumoAula() != null) {
            this.resumoAula = dados.resumoAula();
        }
        if (dados.topicosSlides() != null) {
            this.topicosSlides = dados.topicosSlides();
        }
        if (dados.transcricaoCompleta() != null) {
            this.transcricaoCompleta = dados.transcricaoCompleta();
        }
        if (dados.quiz() != null) {
            this.quiz = dados.quiz();
        }
        if (dados.ordem() != null) {
            this.ordem = dados.ordem();
        }
        validarConteudo();
    }

    public void validarConteudo() {
        if (this.tipo == TipoRecurso.QUIZ) {
            if (this.quiz == null
                    || this.quiz.getEnunciado() == null || this.quiz.getEnunciado().isBlank()
                    || this.quiz.getRespostaCorreta() == null) {
                throw new IllegalArgumentException("Para recursos do tipo QUIZ, o enunciado e o índice da resposta correta são obrigatórios.");
            }
        } else if (this.tipo == TipoRecurso.TEXTO) {
            if (this.conteudoTexto == null || this.conteudoTexto.isBlank()) {
                throw new IllegalArgumentException("Para recursos do tipo TEXTO, o conteúdo de texto é obrigatório.");
            }
        } else {
            if (this.urlArquivo == null || this.urlArquivo.isBlank()) {
                throw new IllegalArgumentException("Para recursos de mídia ou documento, a URL do arquivo é obrigatória.");
            }
        }
    }
}
