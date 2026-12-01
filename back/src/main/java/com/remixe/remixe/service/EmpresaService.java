package com.remixe.remixe.service;

import com.remixe.remixe.dto.empresa.CriarEmpresaDTO;
import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;
import com.remixe.remixe.model.enums.TipoPlano;
import com.remixe.remixe.repository.EmpresaRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class EmpresaService {
    @Autowired
    EmpresaRepository repository;

    @Autowired
    UsuarioRepository usuarioRepository;

    public List<Empresa> listarTodos() {
        return repository.findAll();
    }

    @Transactional
    public Empresa cadastrar(CriarEmpresaDTO dto) {
        if (dto.razaoSocial() == null || dto.razaoSocial().isBlank()) {
            throw new IllegalArgumentException("A razão social da empresa é obrigatória.");
        }
        String emailLimpo = dto.email() != null ? dto.email().trim().toLowerCase() : "";
        if (!emailLimpo.isEmpty() && usuarioRepository.existsByEmailIgnoreCase(emailLimpo)) {
            throw new IllegalArgumentException("Já existe uma conta cadastrada com este e-mail corporativo.");
        }

        Empresa novaEmpresa = new Empresa();

        novaEmpresa.setRazaoSocial(dto.razaoSocial().trim());
        novaEmpresa.setNomeFantasia(
                dto.nomeFantasia() != null && !dto.nomeFantasia().isBlank()
                        ? dto.nomeFantasia().trim()
                        : dto.razaoSocial().trim()
        );
        novaEmpresa.setCnpj(dto.cnpj() != null ? dto.cnpj().trim() : null);
        novaEmpresa.setSetor(dto.setor());
        novaEmpresa.setTamanho(dto.tamanho());

        TipoPlano planoResolvido = dto.plano();
        if (planoResolvido == null && dto.tamanho() != null) {
            String tam = dto.tamanho();
            if (tam.contains("1.000") && tam.toLowerCase().contains("mais")) {
                planoResolvido = TipoPlano.ENTERPRISE;
            } else if (tam.contains("500") || tam.contains("1.000")) {
                planoResolvido = TipoPlano.CORPORATE;
            } else {
                planoResolvido = TipoPlano.STARTER;
            }
        }
        novaEmpresa.setPlano(planoResolvido != null ? planoResolvido : TipoPlano.STARTER);

        if (dto.dominio() != null && !dto.dominio().isBlank()) {
            novaEmpresa.setDominio(dto.dominio().trim().toLowerCase());
        } else if (emailLimpo.contains("@")) {
            novaEmpresa.setDominio(emailLimpo.substring(emailLimpo.indexOf("@") + 1));
        }

        Empresa empresaSalva = repository.save(novaEmpresa);

        // Se vieram os dados do responsável (tela cadastroEmpresa.jsx), cria o fundador como SUPER_ADMIN ativo
        if (!emailLimpo.isEmpty() && dto.senha() != null && !dto.senha().isBlank()) {
            Usuario admin = new Usuario();
            admin.setNome(
                    dto.nomeResponsavel() != null && !dto.nomeResponsavel().isBlank()
                            ? dto.nomeResponsavel().trim()
                            : dto.razaoSocial().trim()
            );
            admin.setEmail(emailLimpo);
            admin.setTelefone(dto.telefone() != null && !dto.telefone().isBlank() ? dto.telefone().trim() : null);
            admin.setCpf(dto.cpf() != null && !dto.cpf().isBlank() ? dto.cpf().trim() : null);
            admin.setCargo(dto.cargo() != null && !dto.cargo().isBlank() ? dto.cargo().trim() : "Super Admin (Fundador)");
            admin.setSenha(dto.senha());
            admin.setDepartamento(dto.departamento() != null ? dto.departamento() : Departamento.ADMINISTRATIVO);
            admin.setNivelAcesso(NivelAcesso.SUPER_ADMIN);
            admin.setAtivo(true);
            admin.setEmpresa(empresaSalva);
            usuarioRepository.save(admin);
        }

        return empresaSalva;
    }
}
