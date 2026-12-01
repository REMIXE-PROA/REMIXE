import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Style from "../components/css/registerCompany.module.css";

import LoginHeader from "../components/loginHeader";
import FooterLogin from "../components/loginFooter";
import Olho from "../assets/olho.svg";
import {
  formatarTelefone,
  validarCnpjOficial,
  avaliarRequisitosSenhaCorporativa,
} from "../utils/usuarioUtils";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";

const OPCOES_TAMANHO = [
  "1 a 50 colaboradores",
  "51 a 100 colaboradores",
  "101 a 500 colaboradores",
  "501 a 1.000 colaboradores",
  "Mais de 1.000 colaboradores",
];

const OPCOES_SETOR = [
  "Tecnologia e Software (SaaS)",
  "Serviços Financeiros & Fintech",
  "Varejo & E-commerce",
  "Indústria & Logística",
  "Saúde & Educação",
  "Consultoria & Serviços B2B",
];

function formatarCnpj(valor) {
  const digitos = String(valor || "").replace(/\D/g, "").slice(0, 14);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 5) return `${digitos.slice(0, 2)}.${digitos.slice(2)}`;
  if (digitos.length <= 8) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5)}`;
  }
  if (digitos.length <= 12) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8)}`;
  }
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12, 14)}`;
}

function RegisterCompany() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planoParam = (searchParams.get("plano") || "").toUpperCase();

  const tamanhoInicial =
    planoParam === "ENTERPRISE"
      ? "Mais de 1.000 colaboradores"
      : planoParam === "CORPORATE"
      ? "101 a 500 colaboradores"
      : "";

  const [razaoSocial, setRazaoSocial] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [nomeResponsavel, setNomeResponsavel] = useState("");
  const [cargo, setCargo] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tamanho, setTamanho] = useState(tamanhoInicial);
  const [setor, setSetor] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [receberRelatorios, setReceberRelatorios] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [modalLegal, setModalLegal] = useState(null); // "termos" | "privacidade" | null

  // Verificação de e-mail por código OTP no último passo do cadastro corporativo
  const [etapaFinalOtp, setEtapaFinalOtp] = useState(false);
  const [codigoOtp, setCodigoOtp] = useState("");
  const [codigoOtpDemo, setCodigoOtpDemo] = useState("");
  const [enviandoOtp, setEnviandoOtp] = useState(false);

  const solicitarOtpEmail = async () => {
    setErro("");
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      setErro("Informe um e-mail corporativo válido antes de solicitar o código.");
      return false;
    }
    setEnviandoOtp(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/verificacao-email/solicitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(corpo?.erro || "Não foi possível enviar o código de verificação.");
      }
      setCodigoOtpDemo(corpo?.codigoDemonstracao || "");
      setCodigoOtp("");
      setEtapaFinalOtp(true);
      return true;
    } catch (err) {
      setErro(err.message || MENSAGEM_ERRO_CONEXAO);
      return false;
    } finally {
      setEnviandoOtp(false);
    }
  };

  const submeterCadastroEmpresa = async (e) => {
    e.preventDefault();
    setErro("");
    setSucesso("");

    if (razaoSocial.trim().length < 2) {
      setErro("Informe a razão social ou nome da empresa.");
      return;
    }
    const cnpjDigitos = cnpj.replace(/\D/g, "");
    if (cnpjDigitos.length !== 14 || !validarCnpjOficial(cnpjDigitos)) {
      setErro("O CNPJ informado é inválido. Verifique os 14 dígitos.");
      return;
    }
    if (nomeResponsavel.trim().length < 3) {
      setErro("Informe o nome completo do responsável pela conta.");
      return;
    }
    if (!email.trim()) {
      setErro("Informe o e-mail corporativo do administrador.");
      return;
    }
    if (!tamanho) {
      setErro("Selecione o tamanho da empresa.");
      return;
    }
    if (!setor) {
      setErro("Selecione o setor ou segmento principal.");
      return;
    }
    const checkSenha = avaliarRequisitosSenhaCorporativa(senha);
    if (!checkSenha.valida) {
      setErro(checkSenha.mensagemErro);
      return;
    }
    if (senha !== confirmarSenha) {
      setErro("A confirmação de senha não confere.");
      return;
    }
    if (!aceitouTermos) {
      setErro("Você precisa concordar com os Termos de Serviço B2B e Política de Privacidade.");
      return;
    }

    // Se ainda não abriu o último passo de confirmação de e-mail, envia o código agora
    if (!etapaFinalOtp) {
      await solicitarOtpEmail();
      return;
    }

    if (codigoOtp.trim().length < 6) {
      setErro("Digite o código de 6 dígitos enviado ao seu e-mail corporativo para finalizar.");
      return;
    }

    const planoValidado = ["STARTER", "CORPORATE", "BUSINESS", "ENTERPRISE"].includes(planoParam)
      ? planoParam
      : null;

    setEnviando(true);
    try {
      const respOtp = await fetch(`${URL_BACKEND}/usuarios/verificacao-email/validar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          codigo: codigoOtp.trim(),
        }),
      });
      const corpoOtp = await respOtp.json().catch(() => ({}));
      if (!respOtp.ok) {
        throw new Error(corpoOtp?.erro || "Código de verificação de e-mail inválido.");
      }
      const resp = await fetch(`${URL_BACKEND}/empresas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razaoSocial: razaoSocial.trim(),
          nomeFantasia: razaoSocial.trim(),
          cnpj: cnpj.trim(),
          nomeResponsavel: nomeResponsavel.trim(),
          cargo: cargo.trim() || "Head de Tecnologia / RH",
          email: email.trim().toLowerCase(),
          telefone: telefone.trim(),
          tamanho,
          setor,
          plano: planoValidado,
          departamento: "ADMINISTRATIVO",
          senha,
        }),
      });

      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(dados?.erro || "Não foi possível concluir o cadastro corporativo.");
      }

      // Autentica automaticamente o administrador recém-criado
      const loginResp = await fetch(`${URL_BACKEND}/usuarios/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          senha,
        }),
      });

      if (loginResp.ok) {
        const usuarioAdmin = await loginResp.json();
        localStorage.setItem("usuarioLogado", JSON.stringify(usuarioAdmin));
        sessionStorage.setItem("remixeModoGestao", "1");
        window.dispatchEvent(new Event("remixe-auth-changed"));
        navigate("/gestao", { replace: true });
        return;
      }

      setSucesso("Conta corporativa criada com sucesso! Redirecionando para o login...");
      setTimeout(() => {
        navigate("/login");
      }, 1200);
    } catch (err) {
      console.error("Erro ao cadastrar empresa:", err);
      setErro(err.message || MENSAGEM_ERRO_CONEXAO);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={Style.registerCompanyPage}>
      <LoginHeader loginOption={false} />

      <div className={Style.principal}>
        <section className={Style.conteudoEsquerdo}>
          <h1 className={Style.tituloPrincipal}>
            Por que você deveria confiar na{" "}
            <span className={Style.destaqueTitulo}>REMIXE?</span>
          </h1>
          <p className={Style.subtituloDestaque}>
            Transforme conteúdos técnicos em trilhas interativas de alta
            retenção calibradas em tempo real por IA.
          </p>
        </section>

        <section className={Style.conteudoDireito}>
          <h2 className={Style.tituloFormulario}>Cadastre sua empresa na REMIXE</h2>

          {erro && (
            <div
              role="alert"
              style={{
                padding: "12px 16px",
                marginBottom: "16px",
                borderRadius: "10px",
                backgroundColor: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#B91C1C",
                fontSize: "0.88rem",
                fontWeight: "600",
              }}
            >
              {erro}
            </div>
          )}

          {sucesso && (
            <div
              role="status"
              style={{
                padding: "12px 16px",
                marginBottom: "16px",
                borderRadius: "10px",
                backgroundColor: "var(--rx-accent-soft)",
                border: "1px solid var(--rx-accent-border)",
                color: "var(--rx-accent-text)",
                fontSize: "0.88rem",
                fontWeight: "600",
              }}
            >
              {sucesso}
            </div>
          )}

          <form onSubmit={submeterCadastroEmpresa}>
            <div className={Style.grupoSecao}>
              <div className={Style.linhaInputs}>
                <div className={Style.caixaInput}>
                  <label htmlFor="razaoSocial">
                    Nome da Empresa / Razão Social <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="razaoSocial"
                      type="text"
                      placeholder="Ex: Nubank Tecnologia S.A."
                      autoComplete="organization"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className={Style.caixaInput}>
                  <label htmlFor="cnpj">
                    CNPJ / Identificador Fiscal <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="cnpj"
                      type="text"
                      placeholder="00.000.000/0001-00"
                      inputMode="numeric"
                      value={cnpj}
                      onChange={(e) => setCnpj(formatarCnpj(e.target.value))}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={Style.grupoSecao}>
              <div className={Style.linhaInputs}>
                <div className={Style.caixaInput}>
                  <label htmlFor="nomeResponsavel">
                    Nome Completo <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="nomeResponsavel"
                      type="text"
                      placeholder="Carlos Eduardo Silva"
                      autoComplete="name"
                      value={nomeResponsavel}
                      onChange={(e) => setNomeResponsavel(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className={Style.caixaInput}>
                  <label htmlFor="cargo">
                    Cargo na Empresa <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="cargo"
                      type="text"
                      placeholder="Ex: Head de Engenharia, VP, L&D"
                      autoComplete="organization-title"
                      value={cargo}
                      onChange={(e) => setCargo(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>
              <div className={Style.linhaInputs}>
                <div className={Style.caixaInput}>
                  <label htmlFor="email">
                    E-mail Corporativo <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="email"
                      type="email"
                      placeholder="carlos@suaempresa.com"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEtapaFinalOtp(false);
                      }}
                      required
                    />
                  </div>
                </div>
                <div className={Style.caixaInput}>
                  <label htmlFor="telefone">
                    Telefone / WhatsApp Corporativo <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="telefone"
                      type="tel"
                      placeholder="(11) 98765-4321"
                      autoComplete="tel"
                      value={telefone}
                      onChange={(e) => setTelefone(formatarTelefone(e.target.value))}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={Style.grupoSecao}>
              <div className={Style.linhaInputs}>
                <div className={Style.caixaInput}>
                  <label htmlFor="tamanho">
                    Tamanho da Empresa <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <select
                      id="tamanho"
                      value={tamanho}
                      onChange={(e) => setTamanho(e.target.value)}
                      required
                    >
                      <option value="" disabled>
                        Selecione o total de colaboradores
                      </option>
                      {OPCOES_TAMANHO.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                    <span className={Style.setaSelect} aria-hidden="true">▼</span>
                  </div>
                </div>
                <div className={Style.caixaInput}>
                  <label htmlFor="setor">
                    Setor / Segmento <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <select
                      id="setor"
                      value={setor}
                      onChange={(e) => setSetor(e.target.value)}
                      required
                    >
                      <option value="" disabled>
                        Selecione o setor principal
                      </option>
                      {OPCOES_SETOR.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                    <span className={Style.setaSelect} aria-hidden="true">▼</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={Style.grupoSecao}>
              <h3 className={Style.tituloGrupo}>
                <span className={Style.iconeGrupo} aria-hidden="true"></span> Credenciais de Acesso Mestre (mín. 8 caracteres)
              </h3>
              <div className={Style.linhaInputs}>
                <div className={Style.caixaInput}>
                  <label htmlFor="senha">
                    Senha <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="senha"
                      type={mostrarSenha ? "text" : "password"}
                      placeholder="••••••••••••"
                      autoComplete="new-password"
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className={Style.botaoOlho}
                      aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setMostrarSenha((v) => !v)}
                    >
                      <img src={Olho} alt="Alternar visibilidade da senha" />
                    </button>
                  </div>
                </div>
                <div className={Style.caixaInput}>
                  <label htmlFor="confirmarSenha">
                    Confirmar Senha <span className={Style.asterisco}>*</span>
                  </label>
                  <div className={Style.envolveInput}>
                    <span className={Style.iconeInput} aria-hidden="true"></span>
                    <input
                      id="confirmarSenha"
                      type={mostrarConfirmar ? "text" : "password"}
                      placeholder="••••••••••••"
                      autoComplete="new-password"
                      value={confirmarSenha}
                      onChange={(e) => setConfirmarSenha(e.target.value)}
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className={Style.botaoOlho}
                      aria-label={mostrarConfirmar ? "Ocultar confirmação" : "Mostrar confirmação"}
                      onClick={() => setMostrarConfirmar((v) => !v)}
                    >
                      <img src={Olho} alt="Alternar visibilidade da confirmação" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className={Style.areaAceite}>
              <label className={Style.linhaAceite}>
                <input
                  type="checkbox"
                  checked={aceitouTermos}
                  onChange={(e) => setAceitouTermos(e.target.checked)}
                  required
                />
                <span className={Style.textoAceite}>
                  Concordo com os{" "}
                  <button
                    type="button"
                    onClick={() => setModalLegal("termos")}
                    className={Style.linkVerde}
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit" }}
                  >
                    Termos de Serviço B2B
                  </button>{" "}
                  e a{" "}
                  <button
                    type="button"
                    onClick={() => setModalLegal("privacidade")}
                    className={Style.linkVerde}
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit" }}
                  >
                    Política de Privacidade da REMIXE
                  </button>{" "}
                  sob padrões LGPD/GDPR.
                </span>
              </label>
              <label className={Style.linhaAceite}>
                <input
                  type="checkbox"
                  checked={receberRelatorios}
                  onChange={(e) => setReceberRelatorios(e.target.checked)}
                />
                <span className={Style.textoAceite}>
                  Desejo receber relatórios mensais e benchmarking de tendências
                  de capacitação técnica do mercado latino-americano.
                </span>
              </label>
            </div>

            {etapaFinalOtp && (
              <div
                style={{
                  marginBottom: "16px",
                  padding: "16px",
                  borderRadius: "14px",
                  border: "1.5px solid #8B5CF6",
                  backgroundColor: "var(--rx-bg-subtle, #F8FAFC)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--rx-text-primary)" }}>
                  Último Passo: Confirme o código de 6 dígitos enviado para <strong>{email}</strong>
                </div>

                {codigoOtpDemo && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.78rem",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1px dashed #8B5CF6",
                      backgroundColor: "rgba(139, 92, 246, 0.08)",
                    }}
                  >
                    <span>
                      Modo local (sem SMTP ativo): <strong>{codigoOtpDemo}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCodigoOtp(codigoOtpDemo)}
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

                <div style={{ display: "flex", gap: "10px" }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={codigoOtp}
                    onChange={(e) => setCodigoOtp(e.target.value.replace(/\D/g, ""))}
                    style={{
                      flex: 1,
                      padding: "10px 14px",
                      borderRadius: "10px",
                      border: "1px solid var(--rx-border-strong, #CBD5E1)",
                      fontSize: "1rem",
                      fontWeight: 800,
                      letterSpacing: "0.25em",
                      textAlign: "center",
                    }}
                  />
                  <button
                    type="button"
                    onClick={solicitarOtpEmail}
                    disabled={enviandoOtp}
                    style={{
                      padding: "0 14px",
                      borderRadius: "10px",
                      border: "1px solid var(--rx-border-strong, #CBD5E1)",
                      background: "var(--rx-bg-surface, #FFFFFF)",
                      color: "var(--rx-text-primary)",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {enviandoOtp ? "Enviando..." : "Reenviar Código"}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className={Style.botaoSubmeter}
              disabled={enviando || enviandoOtp}
            >
              <span>
                {enviando
                  ? "Confirmando e criando ambiente corporativo..."
                  : enviandoOtp
                  ? "Enviando código para o seu e-mail..."
                  : etapaFinalOtp
                  ? "Confirmar Código & Criar Conta Corporativa"
                  : "Continuar e Confirmar E-mail →"}
              </span>
            </button>

            <div className={Style.areaLogin}>
              Já possui conta corporativa?{" "}
              <Link to="/login-empresa" className={Style.linkVerde}>
                Fazer Login
              </Link>
            </div>
          </form>
        </section>
      </div>

      {modalLegal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setModalLegal(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--rx-bg-surface)",
              borderRadius: "16px",
              maxWidth: "560px",
              width: "100%",
              padding: "28px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.25)",
              color: "var(--rx-text-primary)",
            }}
          >
            <h3 style={{ margin: "0 0 12px", fontSize: "1.2rem", color: "var(--rx-primary-text)" }}>
              {modalLegal === "termos"
                ? "Termos de Serviço Corporativo B2B — REMIXE"
                : "Política de Privacidade e Governança LGPD — REMIXE"}
            </h3>
            <p style={{ fontSize: "0.92rem", lineHeight: 1.6, color: "var(--rx-text-secondary)", margin: "0 0 16px" }}>
              {modalLegal === "termos"
                ? "A REMIXE disponibiliza um ambiente multi-tenant isolado para sua organização converter vídeos, PDFs e apresentações em trilhas interativas com IA. Os conteúdos enviados permanecem de propriedade exclusiva da empresa contratante e são visíveis apenas aos colaboradores aprovados do seu domínio."
                : "Em conformidade com a LGPD (Lei nº 13.709/2018), os dados cadastrais, métricas de aprendizagem e certificados emitidos são tratados exclusivamente para gestão de treinamento corporativo, com senhas criptografadas via PBKDF2-HMAC-SHA256 e segregação por empresa."}
            </p>
            <button
              type="button"
              onClick={() => setModalLegal(null)}
              style={{
                padding: "10px 20px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "var(--rx-primary)",
                color: "#FFFFFF",
                fontWeight: "700",
                cursor: "pointer",
              }}
            >
              Entendi e Fechar
            </button>
          </div>
        </div>
      )}

      <FooterLogin />
    </div>
  );
}

export default RegisterCompany;
