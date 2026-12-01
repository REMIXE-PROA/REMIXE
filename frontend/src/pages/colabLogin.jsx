import { useState, useEffect } from "react";
import Style from "../components/css/colabLogin.module.css";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import LoginHeader from "../components/loginHeader";
import FooterLogin from "../components/loginFooter";
import {
    DEPARTAMENTOS,
    ROTULOS_DEPARTAMENTO,
    formatarCpf,
    formatarTelefone,
    validarCpfOficial,
    avaliarRequisitosSenhaCorporativa,
} from "../utils/usuarioUtils";
import {
    obterRotaInicialPorPerfil,
    usuarioPodeAcessarDestino,
} from "../utils/progressoCurso";
import { URL_BACKEND, MODO_DEMO, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";

function ColabLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const modo =
        searchParams.get("modo") === "cadastro" ? "cadastro" : "login";

    // Estado do Login
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [mostrarSenhaLogin, setMostrarSenhaLogin] = useState(false);
    const [erro, setErro] = useState("");
    const [avisoPendente, setAvisoPendente] = useState("");
    const [carregando, setCarregando] = useState(false);

    // Empresas para seleção no autocadastro
    const [empresas, setEmpresas] = useState([]);

    // Estado do Autocadastro de Funcionário (todos os campos de tb_usuario)
    const [etapaCadastro, setEtapaCadastro] = useState(1);
    const [cadNome, setCadNome] = useState("");
    const [cadEmail, setCadEmail] = useState("");
    const [cadCpf, setCadCpf] = useState("");
    const [cadTelefone, setCadTelefone] = useState("");
    const [cadEmpresaId, setCadEmpresaId] = useState("");
    const [cadDepartamento, setCadDepartamento] = useState("TI");
    const [cadCargo, setCadCargo] = useState("");
    const [cadMatricula, setCadMatricula] = useState("");
    const [cadSenha, setCadSenha] = useState("");
    const [cadConfirmarSenha, setCadConfirmarSenha] = useState("");
    const [mostrarCadSenha, setMostrarCadSenha] = useState(false);
    const [mostrarCadConfirmar, setMostrarCadConfirmar] = useState(false);
    const [cadErro, setCadErro] = useState("");
    const [cadSucesso, setCadSucesso] = useState("");
    const [cadEnviando, setCadEnviando] = useState(false);

    // Verificação de e-mail por código OTP no autocadastro (Etapa 4 final)
    const [emailVerificado, setEmailVerificado] = useState(false);
    const [codigoOtpEmail, setCodigoOtpEmail] = useState("");
    const [codigoOtpDemo, setCodigoOtpDemo] = useState("");
    const [enviandoOtpEmail, setEnviandoOtpEmail] = useState(false);

    useEffect(() => {
        let cancelado = false;
        fetch(`${URL_BACKEND}/empresas`)
            .then((res) => (res.ok ? res.json() : []))
            .then((lista) => {
                if (cancelado) return;
                const validas = Array.isArray(lista) ? lista : [];
                setEmpresas(validas);
                if (validas.length > 0) {
                    setCadEmpresaId((atual) => atual || String(validas[0].id));
                }
            })
            .catch(() => {});
        return () => {
            cancelado = true;
        };
    }, []);

    const autenticarCredenciais = async (emailAlvo, senhaAlvo) => {
        setErro("");
        setAvisoPendente("");
        setCarregando(true);
        try {
            const resp = await fetch(`${URL_BACKEND}/usuarios/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: emailAlvo, senha: senhaAlvo }),
            });

            if (resp.ok) {
                const usuario = await resp.json();
                localStorage.setItem("usuarioLogado", JSON.stringify(usuario));
                const nivel = String(usuario.nivelAcesso || "").toUpperCase();
                if (nivel === "ADMIN" || nivel === "GESTOR" || nivel === "SUPER_ADMIN") {
                    sessionStorage.setItem("remixeModoGestao", "1");
                } else {
                    sessionStorage.removeItem("remixeModoGestao");
                }
                const destinoSolicitado = location.state?.from;
                const destinoFinal =
                    destinoSolicitado && usuarioPodeAcessarDestino(usuario, destinoSolicitado)
                        ? destinoSolicitado
                        : obterRotaInicialPorPerfil(usuario);

                window.dispatchEvent(new Event("remixe-auth-changed"));
                navigate(destinoFinal, { replace: true });
            } else {
                const corpo = await resp.json().catch(() => ({}));
                const msg = corpo?.erro || corpo?.message || "";
                if (resp.status === 403 || msg.toLowerCase().includes("aprova") || msg.toLowerCase().includes("inativo")) {
                    setAvisoPendente(
                        msg || "Seu cadastro ainda está aguardando aprovação do administrador da sua empresa."
                    );
                } else {
                    setErro(msg || "E-mail ou senha inválidos.");
                }
            }
        } catch (err) {
            console.error("Erro no login:", err);
            setErro(MENSAGEM_ERRO_CONEXAO);
        } finally {
            setCarregando(false);
        }
    };

    const fazerLogin = async (e) => {
        e.preventDefault();
        await autenticarCredenciais(email, senha);
    };

    const entrarDemoRapido = (emailDemo) => {
        setEmail(emailDemo);
        setSenha("senhaSegura123");
        autenticarCredenciais(emailDemo, "senhaSegura123");
    };

    const enviarCodigoConfirmacaoEmail = async () => {
        setCadErro("");
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!cadEmail.trim() || !emailRegex.test(cadEmail.trim())) {
            setCadErro("Informe um e-mail corporativo válido antes de solicitar o código.");
            return false;
        }
        setEnviandoOtpEmail(true);
        try {
            const resp = await fetch(`${URL_BACKEND}/usuarios/verificacao-email/solicitar`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: cadEmail.trim().toLowerCase() }),
            });
            const corpo = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                throw new Error(corpo?.erro || "Não foi possível enviar o código de verificação.");
            }
            setCodigoOtpDemo(corpo?.codigoDemonstracao || "");
            setCodigoOtpEmail("");
            return true;
        } catch (err) {
            setCadErro(err.message || MENSAGEM_ERRO_CONEXAO);
            return false;
        } finally {
            setEnviandoOtpEmail(false);
        }
    };

    const avancarEtapaCadastro = async () => {
        setCadErro("");
        if (etapaCadastro === 1) {
            if (cadNome.trim().length < 3) {
                setCadErro("Informe seu nome completo (mínimo de 3 caracteres).");
                return;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!cadEmail.trim() || !emailRegex.test(cadEmail.trim())) {
                setCadErro("Informe um e-mail corporativo válido.");
                return;
            }
            const cpfDigitos = cadCpf.replace(/\D/g, "");
            if (cpfDigitos.length > 0 && !validarCpfOficial(cpfDigitos)) {
                setCadErro("O CPF informado é inválido. Verifique os dígitos.");
                return;
            }
            setEtapaCadastro(2);
            return;
        }
        if (etapaCadastro === 2) {
            if (!cadEmpresaId) {
                setCadErro("Selecione a empresa onde você trabalha.");
                return;
            }
            setEtapaCadastro(3);
            return;
        }
        if (etapaCadastro === 3) {
            const checkSenha = avaliarRequisitosSenhaCorporativa(cadSenha);
            if (!checkSenha.valida) {
                setCadErro(checkSenha.mensagemErro);
                return;
            }
            if (cadSenha !== cadConfirmarSenha) {
                setCadErro("As senhas digitadas não conferem.");
                return;
            }
            const enviado = await enviarCodigoConfirmacaoEmail();
            if (enviado) {
                setEtapaCadastro(4);
            }
        }
    };

    const fazerAutocadastro = async (e) => {
        e.preventDefault();
        setCadErro("");
        setCadSucesso("");

        if (etapaCadastro < 4) {
            await avancarEtapaCadastro();
            return;
        }

        if (codigoOtpEmail.trim().length < 6) {
            setCadErro("Digite o código de 6 dígitos enviado para o seu e-mail para concluir o cadastro.");
            return;
        }

        const cpfDigitos = cadCpf.replace(/\D/g, "");
        setCadEnviando(true);
        try {
            if (!emailVerificado) {
                const respOtp = await fetch(`${URL_BACKEND}/usuarios/verificacao-email/validar`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: cadEmail.trim().toLowerCase(),
                        codigo: codigoOtpEmail.trim(),
                    }),
                });
                const corpoOtp = await respOtp.json().catch(() => ({}));
                if (!respOtp.ok) {
                    throw new Error(corpoOtp?.erro || "Código de verificação incorreto.");
                }
                setEmailVerificado(true);
            }

            const payload = {
                nome: cadNome.trim(),
                email: cadEmail.trim().toLowerCase(),
                cpf: cpfDigitos.length === 11 ? cadCpf.trim() : null,
                telefone: cadTelefone.trim() || null,
                cargo: cadCargo.trim() || null,
                matricula: cadMatricula.trim() || null,
                departamento: cadDepartamento,
                empresaId: Number(cadEmpresaId),
                senha: cadSenha,
            };

            const resp = await fetch(`${URL_BACKEND}/usuarios/autocadastro`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!resp.ok) {
                const corpo = await resp.json().catch(() => ({}));
                const msgErro =
                    corpo?.erro ||
                    corpo?.errors?.[0]?.defaultMessage ||
                    corpo?.message ||
                    "Não foi possível concluir seu cadastro.";
                throw new Error(msgErro);
            }

            setCadSucesso(
                "Solicitação enviada! Seu cadastro foi registrado como pendente. Assim que o Super Admin da sua empresa aprovar, você poderá entrar com este e-mail e senha."
            );
            setEmail(cadEmail.trim().toLowerCase());
            setSenha("");
            setCadNome("");
            setCadEmail("");
            setCadCpf("");
            setCadTelefone("");
            setCadCargo("");
            setCadMatricula("");
            setCadSenha("");
            setCadConfirmarSenha("");
            setEtapaCadastro(1);
        } catch (err) {
            console.error("Erro no autocadastro:", err);
            setCadErro(err.message || MENSAGEM_ERRO_CONEXAO);
        } finally {
            setCadEnviando(false);
        }
    };

    const alternarModo = (novoModo) => {
        if (novoModo === "cadastro") {
            setSearchParams({ modo: "cadastro" }, { replace: true });
        } else {
            setSearchParams({}, { replace: true });
        }
        setEtapaCadastro(1);
        setErro("");
        setAvisoPendente("");
        setCadErro("");
        setCadSucesso("");
    };

    return (
        <div className={Style.colabLogingPage}>
            <LoginHeader />

            <div className={Style.content}>
                <section className={Style.secaoPrincipal}>
                    <div className={Style.textRemixe}>
                        <p className={Style.tituloPrincipal}>
                            Sua jornada técnica <br />
                            adaptativa{" "}
                            <span className={Style.destaqueTitulo}>molda-se a</span>
                            <span className={Style.destaqueTitulo2}>o seu raciocínio.</span>
                        </p>
                        <p className={Style.subtituloPrincipal}>
                            A atmosfera de aprendizagem que converte qualquer conteúdo em tempo <br />
                            real:{" "}
                            <span className={Style.destaqueSubtitulo}>
                                alterne entre Slides, Vídeos Gerativos, <br />
                                Desafios Gamificados ou PDFs.
                            </span>
                        </p>
                    </div>
                </section>

                <section className={Style.secaoLogin}>
                    <div className={Style.cardLogin}>
                        <div className={Style.modeTabs} role="tablist" aria-label="Acesso ou cadastro">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={modo === "login"}
                                className={`${Style.modeTabBtn} ${modo === "login" ? Style.modeTabBtnActive : ""}`}
                                onClick={() => alternarModo("login")}
                            >
                                Entrar
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={modo === "cadastro"}
                                className={`${Style.modeTabBtn} ${modo === "cadastro" ? Style.modeTabBtnActive : ""}`}
                                onClick={() => alternarModo("cadastro")}
                            >
                                Cadastre-se
                            </button>
                        </div>

                        {modo === "login" ? (
                            <>
                                <h1 className={Style.loginTitulo}>Acesse sua conta</h1>
                                <p className={Style.loginSubtitulo}>
                                    Entre com seu e-mail corporativo. O sistema identifica automaticamente seu perfil de acesso.
                                </p>

                                {MODO_DEMO && (
                                <div style={{ marginBottom: "14px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            entrarDemoRapido("mariana.tavares.9933@cupertinolearn.com.br")
                                        }
                                        style={{
                                            padding: "5px 11px",
                                            borderRadius: "999px",
                                            border: "1px solid var(--rx-accent-border)",
                                            backgroundColor: "var(--rx-accent-soft)",
                                            color: "var(--rx-accent-text)",
                                            fontSize: "0.74rem",
                                            fontWeight: "700",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Super Admin
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            entrarDemoRapido("juliana.martins@cupertinolearn.com.br")
                                        }
                                        style={{
                                            padding: "5px 11px",
                                            borderRadius: "999px",
                                            border: "1px solid var(--rx-primary-border)",
                                            backgroundColor: "var(--rx-primary-soft)",
                                            color: "var(--rx-text-primary)",
                                            fontSize: "0.74rem",
                                            fontWeight: "700",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Admin
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            entrarDemoRapido("pedro.dias@cupertinolearn.com.br")
                                        }
                                        style={{
                                            padding: "5px 11px",
                                            borderRadius: "999px",
                                            border: "1px solid var(--rx-border-subtle)",
                                            backgroundColor: "var(--rx-bg-subtle)",
                                            color: "var(--rx-text-secondary)",
                                            fontSize: "0.74rem",
                                            fontWeight: "700",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Gestor
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            entrarDemoRapido("lucas.almeida@cupertinolearn.com.br")
                                        }
                                        style={{
                                            padding: "5px 11px",
                                            borderRadius: "999px",
                                            border: "1px solid #BFDBFE",
                                            backgroundColor: "#EFF6FF",
                                            color: "#1D4ED8",
                                            fontSize: "0.74rem",
                                            fontWeight: "700",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Aluno
                                    </button>
                                </div>
                                )}

                                <form className={Style.authForm} onSubmit={fazerLogin}>
                                    <div>
                                        <div className={Style.grupoFormulario}>
                                            <label htmlFor="email" className={Style.labelFormulario}>
                                                E-mail corporativo
                                            </label>
                                            <div className={Style.formularioInput}>
                                                <input
                                                    className={Style.inputEmail}
                                                    id="email"
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    placeholder="nome@suaempresa.com.br"
                                                    autoComplete="email"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className={Style.grupoFormulario}>
                                            <label htmlFor="senha" className={Style.labelFormulario}>
                                                Senha de acesso
                                            </label>
                                            <div className={Style.formularioInput} style={{ position: "relative" }}>
                                                <input
                                                    className={Style.inputSenha}
                                                    id="senha"
                                                    type={mostrarSenhaLogin ? "text" : "password"}
                                                    value={senha}
                                                    onChange={(e) => {
                                                        setSenha(e.target.value);
                                                        if (erro) setErro("");
                                                    }}
                                                    placeholder="••••••••"
                                                    autoComplete="current-password"
                                                    style={{ paddingRight: "68px" }}
                                                    required
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setMostrarSenhaLogin((v) => !v)}
                                                    aria-label={mostrarSenhaLogin ? "Ocultar senha" : "Mostrar senha"}
                                                    style={{
                                                        position: "absolute",
                                                        right: "10px",
                                                        top: "50%",
                                                        transform: "translateY(-50%)",
                                                        background: "none",
                                                        border: "none",
                                                        color: "var(--rx-text-muted)",
                                                        cursor: "pointer",
                                                        fontSize: "0.78rem",
                                                        fontWeight: "700",
                                                        padding: "4px 6px",
                                                    }}
                                                >
                                                    {mostrarSenhaLogin ? "Ocultar" : "Mostrar"}
                                                </button>
                                            </div>
                                        </div>

                                        <div className={Style.formBanco}>
                                            <Link
                                                to={
                                                    email.trim()
                                                        ? `/recuperar-senha?email=${encodeURIComponent(email.trim())}`
                                                        : "/recuperar-senha"
                                                }
                                                className={Style.senhaEsquecida}
                                            >
                                                Esqueceu a senha?
                                            </Link>
                                        </div>

                                        {avisoPendente && (
                                            <div className={Style.alertaPendente} role="alert">
                                                ⏳ {avisoPendente}
                                            </div>
                                        )}

                                        {erro && (
                                            <div className={Style.alertaErro} role="alert">
                                                {erro}
                                            </div>
                                        )}
                                    </div>

                                    <div className={Style.authBottomActions}>
                                        <button type="submit" className={Style.acessarPlataforma} disabled={carregando}>
                                            {carregando ? "Entrando..." : "Entrar na Plataforma"}
                                        </button>

                                        <div className={Style.authFooterLinks}>
                                            <div>
                                                É colaborador e ainda não tem acesso?{" "}
                                                <button
                                                    type="button"
                                                    onClick={() => alternarModo("cadastro")}
                                                    className={Style.authInlineLinkBtn}
                                                >
                                                    Solicitar cadastro
                                                </button>
                                            </div>
                                            <div>
                                                Sua empresa ainda não tem conta?{" "}
                                                <Link to="/CadastroEmpresa" className={Style.authInlineLink}>
                                                    Cadastrar empresa
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </>
                        ) : (
                            <>
                                <h1 className={Style.loginTitulo}>Cadastro de Funcionário</h1>
                                <p className={Style.loginSubtitulo}>
                                    Etapa {etapaCadastro} de 4 —{" "}
                                    {etapaCadastro === 1
                                        ? "Identificação e contato pessoal"
                                        : etapaCadastro === 2
                                        ? "Empresa, setor e função corporativa"
                                        : etapaCadastro === 3
                                        ? "Definição da senha de acesso"
                                        : "Confirmação do código enviado ao seu e-mail"}
                                </p>

                                <div className={Style.cadastroStepper} aria-label="Etapas do cadastro">
                                    {[
                                        { num: 1, label: "1. Pessoal" },
                                        { num: 2, label: "2. Corporativo" },
                                        { num: 3, label: "3. Senha" },
                                        { num: 4, label: "4. E-mail" },
                                    ].map((st) => {
                                        const ativo = etapaCadastro === st.num;
                                        const concluido = etapaCadastro > st.num;
                                        return (
                                            <button
                                                key={st.num}
                                                type="button"
                                                onClick={() => {
                                                    if (st.num < etapaCadastro) {
                                                        setCadErro("");
                                                        setEtapaCadastro(st.num);
                                                    } else if (st.num === etapaCadastro + 1) {
                                                        avancarEtapaCadastro();
                                                    }
                                                }}
                                                className={`${Style.cadastroStepPill} ${
                                                    ativo
                                                        ? Style.cadastroStepPillActive
                                                        : concluido
                                                        ? Style.cadastroStepPillDone
                                                        : ""
                                                }`}
                                            >
                                                {concluido ? `✓ ${st.label}` : st.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <form className={Style.authForm} onSubmit={fazerAutocadastro}>
                                    <div>
                                        {etapaCadastro === 1 && (
                                            <>
                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-nome" className={Style.cadastroLabel}>
                                                        Nome Completo *
                                                    </label>
                                                    <input
                                                        id="cad-nome"
                                                        type="text"
                                                        className={Style.cadastroInput}
                                                        placeholder="Digite seu nome completo"
                                                        value={cadNome}
                                                        onChange={(e) => {
                                                            setCadNome(e.target.value);
                                                            if (cadErro) setCadErro("");
                                                        }}
                                                        maxLength={150}
                                                        required
                                                    />
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-email" className={Style.cadastroLabel}>
                                                        E-mail Corporativo *
                                                    </label>
                                                    <input
                                                        id="cad-email"
                                                        type="email"
                                                        className={Style.cadastroInput}
                                                        placeholder="voce@empresa.com.br"
                                                        value={cadEmail}
                                                        onChange={(e) => {
                                                            setCadEmail(e.target.value);
                                                            setEmailVerificado(false);
                                                            if (cadErro) setCadErro("");
                                                        }}
                                                        required
                                                    />
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-cpf" className={Style.cadastroLabel}>
                                                        CPF
                                                    </label>
                                                    <input
                                                        id="cad-cpf"
                                                        type="text"
                                                        className={Style.cadastroInput}
                                                        placeholder="000.000.000-00"
                                                        value={cadCpf}
                                                        onChange={(e) => {
                                                            setCadCpf(formatarCpf(e.target.value));
                                                            if (cadErro) setCadErro("");
                                                        }}
                                                        maxLength={14}
                                                    />
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-tel" className={Style.cadastroLabel}>
                                                        Telefone / WhatsApp
                                                    </label>
                                                    <input
                                                        id="cad-tel"
                                                        type="tel"
                                                        className={Style.cadastroInput}
                                                        placeholder="(11) 98765-4321"
                                                        value={cadTelefone}
                                                        onChange={(e) => {
                                                            setCadTelefone(formatarTelefone(e.target.value));
                                                            if (cadErro) setCadErro("");
                                                        }}
                                                        maxLength={15}
                                                    />
                                                </div>
                                            </>
                                        )}

                                        {etapaCadastro === 2 && (
                                            <>
                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-empresa" className={Style.cadastroLabel}>
                                                        Empresa *
                                                    </label>
                                                    <select
                                                        id="cad-empresa"
                                                        className={Style.cadastroSelect}
                                                        value={cadEmpresaId}
                                                        onChange={(e) => setCadEmpresaId(e.target.value)}
                                                        required
                                                    >
                                                        <option value="">Selecione a empresa...</option>
                                                        {empresas.map((emp) => (
                                                            <option key={emp.id} value={String(emp.id)}>
                                                                {emp.nomeFantasia || emp.razaoSocial}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-dept" className={Style.cadastroLabel}>
                                                        Departamento *
                                                    </label>
                                                    <select
                                                        id="cad-dept"
                                                        className={Style.cadastroSelect}
                                                        value={cadDepartamento}
                                                        onChange={(e) => setCadDepartamento(e.target.value)}
                                                        required
                                                    >
                                                        {DEPARTAMENTOS.map((dept) => (
                                                            <option key={dept} value={dept}>
                                                                {ROTULOS_DEPARTAMENTO[dept] || dept}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-cargo" className={Style.cadastroLabel}>
                                                        Cargo / Função
                                                    </label>
                                                    <input
                                                        id="cad-cargo"
                                                        type="text"
                                                        className={Style.cadastroInput}
                                                        placeholder="Ex: Analista de Sistemas"
                                                        value={cadCargo}
                                                        onChange={(e) => setCadCargo(e.target.value)}
                                                    />
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-matricula" className={Style.cadastroLabel}>
                                                        Matrícula Interna
                                                    </label>
                                                    <input
                                                        id="cad-matricula"
                                                        type="text"
                                                        className={Style.cadastroInput}
                                                        placeholder="Ex: RMX-1042"
                                                        value={cadMatricula}
                                                        onChange={(e) => setCadMatricula(e.target.value)}
                                                    />
                                                </div>
                                            </>
                                        )}

                                        {etapaCadastro === 3 && (
                                            <>
                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-senha" className={Style.cadastroLabel}>
                                                        Senha (mín. 8 caracteres) *
                                                    </label>
                                                    <div style={{ position: "relative" }}>
                                                        <input
                                                            id="cad-senha"
                                                            type={mostrarCadSenha ? "text" : "password"}
                                                            className={Style.cadastroInput}
                                                            placeholder="Mínimo 8 caracteres"
                                                            value={cadSenha}
                                                            onChange={(e) => {
                                                                setCadSenha(e.target.value);
                                                                if (cadErro) setCadErro("");
                                                            }}
                                                            autoComplete="new-password"
                                                            minLength={8}
                                                            style={{ paddingRight: "64px" }}
                                                            required
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setMostrarCadSenha((v) => !v)}
                                                            aria-label={mostrarCadSenha ? "Ocultar senha" : "Mostrar senha"}
                                                            style={{
                                                                position: "absolute",
                                                                right: "8px",
                                                                top: "50%",
                                                                transform: "translateY(-50%)",
                                                                background: "none",
                                                                border: "none",
                                                                color: "var(--rx-text-muted)",
                                                                cursor: "pointer",
                                                                fontSize: "0.75rem",
                                                                fontWeight: "700",
                                                                padding: "4px 6px",
                                                            }}
                                                        >
                                                            {mostrarCadSenha ? "Ocultar" : "Mostrar"}
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-confirma" className={Style.cadastroLabel}>
                                                        Confirmar Senha *
                                                    </label>
                                                    <div style={{ position: "relative" }}>
                                                        <input
                                                            id="cad-confirma"
                                                            type={mostrarCadConfirmar ? "text" : "password"}
                                                            className={Style.cadastroInput}
                                                            placeholder="Repita a senha"
                                                            value={cadConfirmarSenha}
                                                            onChange={(e) => {
                                                                setCadConfirmarSenha(e.target.value);
                                                                if (cadErro) setCadErro("");
                                                            }}
                                                            autoComplete="new-password"
                                                            minLength={8}
                                                            style={{ paddingRight: "64px" }}
                                                            required
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setMostrarCadConfirmar((v) => !v)}
                                                            aria-label={mostrarCadConfirmar ? "Ocultar confirmação de senha" : "Mostrar confirmação de senha"}
                                                            style={{
                                                                position: "absolute",
                                                                right: "8px",
                                                                top: "50%",
                                                                transform: "translateY(-50%)",
                                                                background: "none",
                                                                border: "none",
                                                                color: "var(--rx-text-muted)",
                                                                cursor: "pointer",
                                                                fontSize: "0.75rem",
                                                                fontWeight: "700",
                                                                padding: "4px 6px",
                                                            }}
                                                        >
                                                            {mostrarCadConfirmar ? "Ocultar" : "Mostrar"}
                                                        </button>
                                                    </div>
                                                </div>

                                                <p className={Style.avisoAprovacao}>
                                                    <strong>Resumo:</strong> {cadNome || "Colaborador"} ({cadEmail || "e-mail"}) • Setor{" "}
                                                    <strong>{ROTULOS_DEPARTAMENTO[cadDepartamento] || cadDepartamento}</strong>. No próximo passo você confirmará o código enviado para o seu e-mail.
                                                </p>
                                            </>
                                        )}

                                        {etapaCadastro === 4 && (
                                            <>
                                                <div className={Style.avisoAprovacao} style={{ marginBottom: "12px" }}>
                                                    Enviamos um código de verificação de 6 dígitos para{" "}
                                                    <strong>{cadEmail}</strong>. Digite o código abaixo para confirmar seu e-mail e finalizar o cadastro.
                                                </div>

                                                {codigoOtpDemo && (
                                                    <div
                                                        style={{
                                                            marginBottom: "10px",
                                                            padding: "10px 12px",
                                                            borderRadius: "10px",
                                                            border: "1px dashed #8B5CF6",
                                                            backgroundColor: "rgba(139, 92, 246, 0.08)",
                                                            display: "flex",
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                            fontSize: "0.78rem",
                                                        }}
                                                    >
                                                        <span>
                                                            Modo local (sem SMTP ativo): <strong>{codigoOtpDemo}</strong>
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setCodigoOtpEmail(codigoOtpDemo)}
                                                            style={{
                                                                border: "none",
                                                                background: "transparent",
                                                                color: "#7C3AED",
                                                                fontWeight: 800,
                                                                cursor: "pointer",
                                                            }}
                                                        >
                                                            Preencher
                                                        </button>
                                                    </div>
                                                )}

                                                <div className={Style.cadastroField}>
                                                    <label htmlFor="cad-otp-final" className={Style.cadastroLabel}>
                                                        Código de Verificação (6 dígitos) *
                                                    </label>
                                                    <div style={{ display: "flex", gap: "8px" }}>
                                                        <input
                                                            id="cad-otp-final"
                                                            type="text"
                                                            inputMode="numeric"
                                                            maxLength={6}
                                                            className={Style.cadastroInput}
                                                            placeholder="000000"
                                                            value={codigoOtpEmail}
                                                            onChange={(e) => {
                                                                setCodigoOtpEmail(e.target.value.replace(/\D/g, ""));
                                                                if (cadErro) setCadErro("");
                                                            }}
                                                            style={{ letterSpacing: "0.25em", fontWeight: 800, textAlign: "center" }}
                                                            required
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={enviarCodigoConfirmacaoEmail}
                                                            disabled={enviandoOtpEmail}
                                                            style={{
                                                                padding: "0 14px",
                                                                borderRadius: "10px",
                                                                border: "1px solid var(--rx-border-strong, #CBD5E1)",
                                                                background: "var(--rx-bg-subtle, #F8FAFC)",
                                                                color: "var(--rx-text-primary)",
                                                                fontSize: "0.75rem",
                                                                fontWeight: 700,
                                                                cursor: "pointer",
                                                                whiteSpace: "nowrap",
                                                            }}
                                                        >
                                                            {enviandoOtpEmail ? "Enviando..." : "Reenviar Código"}
                                                        </button>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {cadErro && (
                                            <div className={Style.alertaErro} role="alert">
                                                {cadErro}
                                            </div>
                                        )}

                                        {cadSucesso && (
                                            <div className={Style.alertaSucesso} role="status">
                                                {cadSucesso}
                                                <div style={{ marginTop: "8px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => alternarModo("login")}
                                                        style={{
                                                            background: "var(--rx-primary)",
                                                            color: "#fff",
                                                            border: "none",
                                                            borderRadius: "6px",
                                                            padding: "6px 12px",
                                                            fontWeight: "700",
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        Voltar para Entrar
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className={Style.authBottomActions}>
                                        <div className={Style.cadastroBtnRow}>
                                            {etapaCadastro > 1 && (
                                                <button
                                                    type="button"
                                                    className={Style.cadastroVoltarBtn}
                                                    onClick={() => {
                                                        setCadErro("");
                                                        setEtapaCadastro((et) => Math.max(1, et - 1));
                                                    }}
                                                >
                                                    ← Voltar
                                                </button>
                                            )}

                                            {etapaCadastro < 4 ? (
                                                <button
                                                    type="button"
                                                    className={Style.acessarPlataforma}
                                                    onClick={avancarEtapaCadastro}
                                                    disabled={enviandoOtpEmail}
                                                >
                                                    {enviandoOtpEmail
                                                        ? "Enviando código..."
                                                        : etapaCadastro === 3
                                                        ? "Enviar Código por E-mail →"
                                                        : "Continuar →"}
                                                </button>
                                            ) : (
                                                <button
                                                    type="submit"
                                                    className={Style.acessarPlataforma}
                                                    disabled={cadEnviando || codigoOtpEmail.length < 6}
                                                >
                                                    {cadEnviando ? "Confirmando e enviando..." : "Confirmar Código & Finalizar"}
                                                </button>
                                            )}
                                        </div>

                                        <div className={Style.authFooterLinks}>
                                            <div>
                                                Já possui conta aprovada?{" "}
                                                <button
                                                    type="button"
                                                    onClick={() => alternarModo("login")}
                                                    className={Style.authInlineLinkBtn}
                                                >
                                                    Entrar na plataforma
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </section>
            </div>
            <FooterLogin />
        </div>
    );
}

export default ColabLogin;
