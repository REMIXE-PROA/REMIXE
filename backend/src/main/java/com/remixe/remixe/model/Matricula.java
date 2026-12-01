package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.remixe.remixe.model.enums.StatusMatricula;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "tb_matricula",
        uniqueConstraints = @UniqueConstraint(columnNames = {"aluno_id", "curso_id"})
)
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Matricula {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "aluno_id", nullable = false)
    private Usuario aluno;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "curso_id", nullable = false)
    private Curso curso;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataMatricula;

    @Column(nullable = false)
    private Double progresso = 0.0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatusMatricula status;

    @ManyToMany
    @JoinTable(
            name = "tb_matricula_recursos_concluidos",
            joinColumns = @JoinColumn(name = "matricula_id"),
            inverseJoinColumns = @JoinColumn(name = "recurso_id")
    )
    private List<RecursoEducacional> recursosConcluidos = new ArrayList<>();

    private Integer totalTentativasQuiz = 0;

    private Integer totalAcertosQuiz = 0;

    private Double notaAtual = 0.0;

    @OneToMany(mappedBy = "matricula", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ProgressoAulaMatricula> progressoAulas = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        this.dataMatricula = LocalDateTime.now();
        if (this.progresso == null) {
            this.progresso = 0.0;
        }
        if (this.status == null) {
            this.status = StatusMatricula.EM_ANDAMENTO;
        }
        if (this.totalTentativasQuiz == null) {
            this.totalTentativasQuiz = 0;
        }
        if (this.totalAcertosQuiz == null) {
            this.totalAcertosQuiz = 0;
        }
        if (this.notaAtual == null) {
            this.notaAtual = 0.0;
        }
    }

    public void registrarProgresso(Double percentual) {
        if (this.status == StatusMatricula.TRANCADA) {
            throw new IllegalStateException("Não é possível registrar progresso em uma matrícula trancada.");
        }
        if (percentual == null || percentual < 0.0) {
            throw new IllegalArgumentException("O percentual de progresso não pode ser negativo.");
        }
        if (percentual >= 100.0) {
            this.progresso = 100.0;
            this.status = StatusMatricula.CONCLUIDA;
        } else {
            this.progresso = percentual;
        }
    }

    public void trancar() {
        this.status = StatusMatricula.TRANCADA;
    }

    public Boolean isConcluida() {
        return this.status == StatusMatricula.CONCLUIDA;
    }
}
