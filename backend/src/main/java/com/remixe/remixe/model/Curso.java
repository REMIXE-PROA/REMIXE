package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.remixe.remixe.dto.curso.AtualizarCursoDTO;
import com.remixe.remixe.model.enums.Departamento;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "tb_curso")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Curso {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String titulo;

    private String subDescricao;

    @Column(columnDefinition = "TEXT")
    private String descricao;

    private String imagemCapa;

    @Column(nullable = false)
    private Integer cargaHoraria = 1;

    @ElementCollection(targetClass = Departamento.class)
    @Enumerated(EnumType.STRING)
    @CollectionTable(name = "tb_curso_visibilidade", joinColumns = @JoinColumn(name = "curso_id"))
    @Column(name = "departamento")
    private List<Departamento> visibilidade = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id", nullable = false)
    private Empresa empresa;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "autor_id", nullable = false)
    private Usuario autor;

    @Column(nullable = false)
    private Boolean ativo = true;

    private Boolean salvarProgressoAutomaticamente = true;

    private Boolean permitirContinuarOndeParou = true;

    private Boolean emitirCertificado = true;

    private Integer notaMinimaAprovacao = 70;

    private Integer tentativasQuiz = 3;

    private String criterioConclusao;

    private String nomeTurma = "Turma Atual";

    private LocalDate dataInicioTurma;

    private LocalDate dataFimTurma;

    private Integer prazoDiasAcesso = 90;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataCriacao;

    @OneToMany(mappedBy = "curso", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<RecursoEducacional> recursos = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        this.dataCriacao = LocalDateTime.now();
        if (this.ativo == null) {
            this.ativo = true;
        }
        if (this.cargaHoraria == null || this.cargaHoraria <= 0) {
            this.cargaHoraria = 1;
        }
        if (this.salvarProgressoAutomaticamente == null) {
            this.salvarProgressoAutomaticamente = true;
        }
        if (this.permitirContinuarOndeParou == null) {
            this.permitirContinuarOndeParou = true;
        }
        if (this.emitirCertificado == null) {
            this.emitirCertificado = true;
        }
        if (this.notaMinimaAprovacao == null) {
            this.notaMinimaAprovacao = 70;
        }
        if (this.tentativasQuiz == null) {
            this.tentativasQuiz = 3;
        }
        if (this.nomeTurma == null || this.nomeTurma.isBlank()) {
            this.nomeTurma = "Turma Atual";
        }
        if (this.prazoDiasAcesso == null) {
            this.prazoDiasAcesso = 90;
        }
        validarDatasTurma(this.dataInicioTurma, this.dataFimTurma);
    }

    public Curso(String titulo, String descricao, Integer cargaHoraria, List<Departamento> visibilidade, Empresa empresa, Usuario autor, List<RecursoEducacional> recursos) {
        this.titulo = titulo;
        this.descricao = descricao;
        this.cargaHoraria = cargaHoraria;
        this.visibilidade = visibilidade;
        this.empresa = empresa;
        this.autor = autor;
        this.recursos = recursos;
    }

    public void inativar() {
        this.ativo = false;
    }

    public void reativar() {
        this.ativo = true;
    }

    public void atualizarConteudo(AtualizarCursoDTO dados) {
        this.titulo = dados.titulo();
        if (dados.subDescricao() != null) {
            this.subDescricao = dados.subDescricao();
        }
        this.descricao = dados.descricao();
        if (dados.imagemCapa() != null) {
            this.imagemCapa = dados.imagemCapa();
        }
        if (dados.cargaHoraria() != null && dados.cargaHoraria() > 0) {
            this.cargaHoraria = dados.cargaHoraria();
        }
        if (dados.visibilidade() != null) {
            this.visibilidade = dados.visibilidade();
        }
        if (dados.salvarProgressoAutomaticamente() != null) {
            this.salvarProgressoAutomaticamente = dados.salvarProgressoAutomaticamente();
        }
        if (dados.permitirContinuarOndeParou() != null) {
            this.permitirContinuarOndeParou = dados.permitirContinuarOndeParou();
        }
        if (dados.emitirCertificado() != null) {
            this.emitirCertificado = dados.emitirCertificado();
        }
        if (dados.notaMinimaAprovacao() != null) {
            this.notaMinimaAprovacao = dados.notaMinimaAprovacao();
        }
        if (dados.tentativasQuiz() != null) {
            this.tentativasQuiz = dados.tentativasQuiz();
        }
        if (dados.criterioConclusao() != null) {
            this.criterioConclusao = dados.criterioConclusao();
        }
        if (dados.nomeTurma() != null && !dados.nomeTurma().isBlank()) {
            this.nomeTurma = dados.nomeTurma().trim();
        }
        if (dados.prazoDiasAcesso() != null) {
            this.prazoDiasAcesso = Math.max(0, dados.prazoDiasAcesso());
        }
        if (Boolean.TRUE.equals(dados.atualizarPeriodoTurma())) {
            validarDatasTurma(dados.dataInicioTurma(), dados.dataFimTurma());
            this.dataInicioTurma = dados.dataInicioTurma();
            this.dataFimTurma = dados.dataFimTurma();
        } else {
            LocalDate inicioAlvo = dados.dataInicioTurma() != null ? dados.dataInicioTurma() : this.dataInicioTurma;
            LocalDate fimAlvo = dados.dataFimTurma() != null ? dados.dataFimTurma() : this.dataFimTurma;
            validarDatasTurma(inicioAlvo, fimAlvo);
            if (dados.dataInicioTurma() != null) {
                this.dataInicioTurma = dados.dataInicioTurma();
            }
            if (dados.dataFimTurma() != null) {
                this.dataFimTurma = dados.dataFimTurma();
            }
        }
        if (dados.ativo() != null) {
            this.ativo = dados.ativo();
        }
    }

    private void validarDatasTurma(LocalDate inicio, LocalDate fim) {
        if (inicio != null && fim != null && fim.isBefore(inicio)) {
            throw new IllegalArgumentException("A data de encerramento da turma não pode ser anterior à data de início.");
        }
    }

    public int obterPrazoDiasEfetivo() {
        return this.prazoDiasAcesso == null ? 90 : Math.max(0, this.prazoDiasAcesso);
    }

    public boolean verificarTurmaNaoIniciada() {
        return this.dataInicioTurma != null && LocalDate.now().isBefore(this.dataInicioTurma);
    }

    public boolean verificarTurmaEncerrada() {
        return this.dataFimTurma != null && LocalDate.now().isAfter(this.dataFimTurma);
    }

    public LocalDate obterDataLimiteEfetiva(LocalDateTime dataMatricula) {
        LocalDate limitePorDias = null;
        int dias = obterPrazoDiasEfetivo();
        if (dataMatricula != null && dias > 0) {
            limitePorDias = dataMatricula.toLocalDate().plusDays(dias);
        }

        if (this.dataFimTurma != null && limitePorDias != null) {
            return this.dataFimTurma.isBefore(limitePorDias) ? this.dataFimTurma : limitePorDias;
        }
        return this.dataFimTurma != null ? this.dataFimTurma : limitePorDias;
    }

    public boolean verificarAcessoExpirado(LocalDateTime dataMatricula) {
        LocalDate limite = obterDataLimiteEfetiva(dataMatricula);
        return limite != null && LocalDate.now().isAfter(limite);
    }

    public String formatarDataLimite(LocalDate data) {
        if (data == null) return "";
        return data.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
    }

    public Boolean isVisivelPara(Departamento departamento) {
        if (this.visibilidade == null || this.visibilidade.isEmpty()) {
            return true;
        }
        return this.visibilidade.contains(departamento);
    }
}
