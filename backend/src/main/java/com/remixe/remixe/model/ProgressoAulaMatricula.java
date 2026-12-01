package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(
        name = "tb_matricula_progresso_aula",
        uniqueConstraints = @UniqueConstraint(columnNames = {"matricula_id", "recurso_id"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProgressoAulaMatricula {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "matricula_id", nullable = false)
    @JsonIgnore
    private Matricula matricula;

    @Column(name = "recurso_id", nullable = false)
    private Long recursoId;

    @Column(nullable = false)
    private Integer errosConsecutivos = 0;

    @Column(nullable = false)
    private Boolean bloqueadoRevisao = false;

    @Column(nullable = false)
    private Integer totalTentativas = 0;

    @Column(nullable = false)
    private Integer totalAcertos = 0;

    @Column(nullable = false)
    private Boolean concluida = false;

    @Column(nullable = false)
    private Double tempoVideoSegundos = 0.0;

    @PrePersist
    public void prePersist() {
        if (this.errosConsecutivos == null) this.errosConsecutivos = 0;
        if (this.bloqueadoRevisao == null) this.bloqueadoRevisao = false;
        if (this.totalTentativas == null) this.totalTentativas = 0;
        if (this.totalAcertos == null) this.totalAcertos = 0;
        if (this.concluida == null) this.concluida = false;
        if (this.tempoVideoSegundos == null) this.tempoVideoSegundos = 0.0;
    }
}
