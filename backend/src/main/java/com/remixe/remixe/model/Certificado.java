package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "tb_certificado")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Certificado {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String codigoValidacao;

    @JsonIgnore
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "matricula_id", nullable = false, unique = true)
    private Matricula matricula;

    @Column(nullable = false)
    private Long alunoIdSnapshot;

    @Column(nullable = false)
    private Long cursoIdSnapshot;

    @Column(nullable = false)
    private String nomeAlunoSnapshot;

    @Column(nullable = false)
    private String tituloCursoSnapshot;

    @Column(nullable = false)
    private String nomeInstrutorSnapshot;

    @Column(nullable = false)
    private String nomeEmpresaSnapshot;

    @Column(nullable = false)
    private Integer cargaHorariaSnapshot = 1;

    @Column(nullable = false)
    private Integer totalAulasSnapshot = 1;

    private Double notaFinalSnapshot;

    private Integer totalTentativasQuizSnapshot;

    private Integer totalAcertosQuizSnapshot;

    private Integer notaMinimaSnapshot;

    private String criterioConclusaoSnapshot;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataEmissao;

    @Column(nullable = false)
    private Boolean revogado = false;

    private String motivoRevogacao;

    private LocalDateTime dataRevogacao;

    @PrePersist
    public void prePersist() {
        if (this.dataEmissao == null) {
            this.dataEmissao = LocalDateTime.now();
        }
        if (this.revogado == null) {
            this.revogado = false;
        }
    }
}
