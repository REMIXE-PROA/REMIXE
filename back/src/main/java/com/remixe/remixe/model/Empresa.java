package com.remixe.remixe.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.remixe.remixe.dto.empresa.EditarEmpresaDTO;
import com.remixe.remixe.model.enums.TipoPlano;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "tb_empresa")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Empresa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String razaoSocial;
    private String nomeFantasia;
    private String cnpj;
    private String dominio;
    private String setor;
    private String tamanho;
    @Enumerated(EnumType.STRING)
    private TipoPlano plano;
    private Integer limiteUsuarios;
    private Boolean ativo;
    private LocalDateTime dataCadastro;

    public void inativarContrato() {
        if (Boolean.TRUE.equals(this.ativo)) {
            this.ativo = false;
        }
    }

    public void reativarContrato() {
        if (Boolean.FALSE.equals(this.ativo)) {
            this.ativo = true;
        }
    }

    public void editarEmpresa(EditarEmpresaDTO dto) {
        setRazaoSocial(dto.razaoSocial());
        setNomeFantasia(dto.nomeFantasia());
        setDominio(dto.dominio());
        if (dto.setor() != null) {
            setSetor(dto.setor());
        }
        if (dto.tamanho() != null) {
            setTamanho(dto.tamanho());
        }
    }

    public Boolean possuiLimiteDisponivel(Integer quantidadeAtual) {
        if (this.limiteUsuarios == null || quantidadeAtual == null) {
            return false;
        }
        return quantidadeAtual < this.limiteUsuarios;
    }

    public void alterarPlano(TipoPlano novoPlano) {
        this.plano = novoPlano;
        if (novoPlano != null) {
            this.limiteUsuarios = novoPlano.getLimiteUsuarios();
        }
    }

    @PrePersist
    public void prePersist() {
        this.dataCadastro = LocalDateTime.now();

        if (this.ativo == null) {
            this.ativo = true;
        }

        if (this.plano == null) {
            this.plano = TipoPlano.STARTER;
        }

        if (this.limiteUsuarios == null) {
            this.limiteUsuarios = this.plano.getLimiteUsuarios();
        }
    }
}
