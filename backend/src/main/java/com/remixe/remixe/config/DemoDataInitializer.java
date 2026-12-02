package com.remixe.remixe.config;

import com.remixe.remixe.model.Empresa;
import com.remixe.remixe.model.Usuario;
import com.remixe.remixe.model.enums.Departamento;
import com.remixe.remixe.model.enums.NivelAcesso;
import com.remixe.remixe.model.enums.TipoPlano;
import com.remixe.remixe.repository.EmpresaRepository;
import com.remixe.remixe.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class DemoDataInitializer implements CommandLineRunner {

    private final EmpresaRepository empresaRepository;
    private final UsuarioRepository usuarioRepository;

    @Value("${app.demo-mode:true}")
    private boolean modoDemoAtivo;

    public DemoDataInitializer(
            EmpresaRepository empresaRepository,
            UsuarioRepository usuarioRepository) {
        this.empresaRepository = empresaRepository;
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!modoDemoAtivo) {
            return;
        }

        Empresa empresaDemo = obterOuCriarEmpresaDemo();

        garantirUsuarioDemo(
                empresaDemo,
                "Mariana Tavares",
                "mariana.tavares.9933@cupertinolearn.com.br",
                "91028374651",
                "(11) 98888-1001",
                "Diretora Global de Educação Corporativa",
                Departamento.ADMINISTRATIVO,
                NivelAcesso.SUPER_ADMIN,
                "RX-0001",
                "{\"VIDEO\":180,\"APRESENTACAO\":340,\"RESUMO_PDF\":620,\"AUDIO\":120,\"DOCUMENTACAO\":210,\"TUTOR_IA\":70}"
        );

        garantirUsuarioDemo(
                empresaDemo,
                "Juliana Martins",
                "juliana.martins@cupertinolearn.com.br",
                "91028374652",
                "(11) 98888-1002",
                "Head de Treinamento & Desenvolvimento",
                Departamento.RH,
                NivelAcesso.ADMIN,
                "RX-0002",
                "{\"VIDEO\":220,\"APRESENTACAO\":580,\"RESUMO_PDF\":260,\"AUDIO\":190,\"DOCUMENTACAO\":90,\"TUTOR_IA\":60}"
        );

        garantirUsuarioDemo(
                empresaDemo,
                "Pedro Dias",
                "pedro.dias@cupertinolearn.com.br",
                "91028374653",
                "(11) 98888-1003",
                "Coordenador de Engenharia e Capacitação",
                Departamento.TI,
                NivelAcesso.GESTOR,
                "RX-0003",
                "{\"VIDEO\":240,\"APRESENTACAO\":150,\"RESUMO_PDF\":190,\"AUDIO\":95,\"DOCUMENTACAO\":720,\"TUTOR_IA\":140}"
        );

        garantirUsuarioDemo(
                empresaDemo,
                "Lucas Almeida",
                "lucas.almeida@cupertinolearn.com.br",
                "91028374654",
                "(11) 98888-1004",
                "Analista de Sistemas Pleno",
                Departamento.TI,
                NivelAcesso.ALUNO,
                "RX-0004",
                "{\"VIDEO\":640,\"APRESENTACAO\":190,\"RESUMO_PDF\":310,\"AUDIO\":210,\"DOCUMENTACAO\":180,\"TUTOR_IA\":105}"
        );
    }

    private Empresa obterOuCriarEmpresaDemo() {
        List<Empresa> todas = empresaRepository.findAll();
        for (Empresa emp : todas) {
            if (emp.getDominio() != null
                    && emp.getDominio().toLowerCase().contains("cupertinolearn")) {
                return emp;
            }
        }
        if (!todas.isEmpty()) {
            return todas.get(0);
        }

        Empresa nova = new Empresa();
        nova.setRazaoSocial("Cupertino Learn Educação Corporativa S.A.");
        nova.setNomeFantasia("Cupertino Learn");
        nova.setCnpj("45123890000177");
        nova.setDominio("cupertinolearn.com.br");
        nova.setSetor("Tecnologia & Educação Corporativa");
        nova.setTamanho("200-500 colaboradores");
        nova.setPlano(TipoPlano.ENTERPRISE);
        nova.setLimiteUsuarios(TipoPlano.ENTERPRISE.getLimiteUsuarios());
        nova.setAtivo(true);
        return empresaRepository.save(nova);
    }

    private void garantirUsuarioDemo(
            Empresa empresa,
            String nome,
            String email,
            String cpf,
            String telefone,
            String cargo,
            Departamento departamento,
            NivelAcesso nivelAcesso,
            String matricula,
            String telemetriaPadraoJson) {
        Usuario existente = usuarioRepository.findByEmailIgnoreCase(email).orElse(null);
        if (existente != null) {
            boolean alterou = false;
            if (!Boolean.TRUE.equals(existente.getAtivo())) {
                existente.setAtivo(true);
                alterou = true;
            }
            if (existente.getNivelAcesso() != nivelAcesso) {
                existente.setNivelAcesso(nivelAcesso);
                alterou = true;
            }
            if (!Usuario.verificarSenha("senhaSegura123", existente.getSenha())) {
                existente.setSenha("senhaSegura123");
                alterou = true;
            }
            if ((existente.getTelemetriaFormatosJson() == null || existente.getTelemetriaFormatosJson().isBlank())
                    && telemetriaPadraoJson != null) {
                existente.setTelemetriaFormatosJson(telemetriaPadraoJson);
                alterou = true;
            }
            if (alterou) {
                usuarioRepository.save(existente);
            }
            return;
        }

        Usuario u = new Usuario();
        u.setNome(nome);
        u.setEmail(email);
        if (!usuarioRepository.existsByCpf(cpf)) {
            u.setCpf(cpf);
        }
        u.setTelefone(telefone);
        u.setCargo(cargo);
        u.setSenha("senhaSegura123");
        u.setEmpresa(empresa);
        u.setAtivo(true);
        u.setDepartamento(departamento);
        u.setNivelAcesso(nivelAcesso);
        u.setMatricula(matricula);
        u.setTelemetriaFormatosJson(telemetriaPadraoJson);
        usuarioRepository.save(u);
    }
}
