import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Style from "../components/css/recuperarSenha.module.css";
import RemixeIcon from "../assets/Remixe_icon.png";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";
const TOTAL_DIGITOS = 6;

function formatarSegundos(segundos) {
  const s = Math.max(0, segundos);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function avaliarForcaSenha(senha) {
  const s = String(senha || "");
  const min8 = s.length >= 8;
  const maiusculaEMinuscula = /[A-Z]/.test(s) && /[a-z]/.test(s);
  const temNumero = /\d/.test(s);
  const temSimbolo = /[^A-Za-z0-9]/.test(s);
  const extraLongo = s.length >= 12;

  const itensAtendidos = [min8, maiusculaEMinuscula, temNumero, temSimbolo].filter(
    Boolean
  ).length;
  const percentual = Math.min(100, itensAtendidos * 20 + (extraLongo && itensAtendidos === 4 ? 20 : 0));

  let rotulo = "FRACA";
  let cor = "#EF4444";
  let nivelClasse = Style.strengthWeak;
  let statusComplexidade = "Requisitos pendentes";

  if (itensAtendidos === 4) {
    rotulo = "FORTE";
    cor = "#8B5CF6";
    nivelClasse = Style.strengthStrong;
    statusComplexidade = "Recomendado";
  } else if (itensAtendidos >= 2) {
    rotulo = "MÉDIA";
    cor = "#F59E0B";
    nivelClasse = Style.strengthMedium;
    statusComplexidade = "Continue reforçando";
  }

  return {
    min8,
    maiusculaEMinuscula,
    temNumero,
    temSimbolo,
    percentual,
    rotulo,
    cor,
    nivelClasse,
    statusComplexidade,
    valida: itensAtendidos === 4,
  };
}

function EyeIcon({ aberto }) {
  if (aberto) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function RecuperarSenha() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const emailQuery = searchParams.get("email") || "";

  const [etapa, setEtapa] = useState(1); // 1 = Envio, 2 = Validação, 3 = Redefinição
  const [email, setEmail] = useState(emailQuery);
  const [emailMascarado, setEmailMascarado] = useState("");
  const [digitos, setDigitos] = useState(() => Array(TOTAL_DIGITOS).fill(""));
  const [codigoDemo, setCodigoDemo] = useState("");
  const [tempoReenvio, setTempoReenvio] = useState(0);
  const [mostrarAjudaTi, setMostrarAjudaTi] = useState(false);

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [avisoSucesso, setAvisoSucesso] = useState("");

  const otpRefs = useRef([]);

  useEffect(() => {
    if (etapa !== 2 || tempoReenvio <= 0) return;
    const timer = setInterval(() => {
      setTempoReenvio((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [etapa, tempoReenvio]);

  const solicitarCodigo = async (e, ehReenvio = false) => {
    if (e) e.preventDefault();
    setErro("");
    setAvisoSucesso("");

    const emailLimpo = email.trim().toLowerCase();
    if (!emailLimpo) {
      setErro("Informe o seu e-mail corporativo.");
      return;
    }

    setCarregando(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/recuperar-senha/solicitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailLimpo }),
      });

      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setErro(corpo?.erro || "Não foi possível enviar o código para este e-mail.");
        return;
      }

      setEmail(emailLimpo);
      setEmailMascarado(corpo?.emailMascarado || emailLimpo);
      setCodigoDemo(corpo?.codigoDemonstracao || "");
      setDigitos(Array(TOTAL_DIGITOS).fill(""));
      setTempoReenvio(60);
      setEtapa(2);
      if (ehReenvio) {
        setAvisoSucesso("Um novo código de 6 dígitos foi enviado para o seu e-mail.");
      }

      setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 60);
    } catch (err) {
      console.error("Erro ao solicitar recuperação de senha:", err);
      setErro(MENSAGEM_ERRO_CONEXAO);
    } finally {
      setCarregando(false);
    }
  };

  const aoAlterarDigito = (indice, valor) => {
    const apenasNumeros = valor.replace(/\D/g, "");
    if (apenasNumeros.length > 1) {
      const proximos = [...digitos];
      for (let i = 0; i < TOTAL_DIGITOS && i < apenasNumeros.length; i += 1) {
        if (indice + i < TOTAL_DIGITOS) {
          proximos[indice + i] = apenasNumeros[i];
        }
      }
      setDigitos(proximos);
      const foco = Math.min(TOTAL_DIGITOS - 1, indice + apenasNumeros.length);
      otpRefs.current[foco]?.focus();
      return;
    }

    const proximos = [...digitos];
    proximos[indice] = apenasNumeros;
    setDigitos(proximos);

    if (apenasNumeros && indice < TOTAL_DIGITOS - 1) {
      otpRefs.current[indice + 1]?.focus();
    }
  };

  const aoTeclarDigito = (indice, e) => {
    if (e.key === "Backspace" && !digitos[indice] && indice > 0) {
      otpRefs.current[indice - 1]?.focus();
    } else if (e.key === "ArrowLeft" && indice > 0) {
      otpRefs.current[indice - 1]?.focus();
    } else if (e.key === "ArrowRight" && indice < TOTAL_DIGITOS - 1) {
      otpRefs.current[indice + 1]?.focus();
    }
  };

  const aoColarCodigo = (e) => {
    const texto = e.clipboardData?.getData("text") || "";
    const nums = texto.replace(/\D/g, "").slice(0, TOTAL_DIGITOS);
    if (!nums) return;
    e.preventDefault();
    const preenchido = Array(TOTAL_DIGITOS)
      .fill("")
      .map((_, i) => nums[i] || "");
    setDigitos(preenchido);
    const foco = Math.min(TOTAL_DIGITOS - 1, nums.length);
    otpRefs.current[foco]?.focus();
  };

  const preencherCodigoDemo = () => {
    if (!codigoDemo) return;
    const arr = Array(TOTAL_DIGITOS)
      .fill("")
      .map((_, i) => codigoDemo[i] || "");
    setDigitos(arr);
    otpRefs.current[TOTAL_DIGITOS - 1]?.focus();
  };

  const codigoCompleto = digitos.join("");

  const validarCodigo = async (e) => {
    e.preventDefault();
    setErro("");
    setAvisoSucesso("");

    if (codigoCompleto.length < TOTAL_DIGITOS) {
      setErro("Digite os 6 dígitos do código de verificação.");
      return;
    }

    setCarregando(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/recuperar-senha/validar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          codigo: codigoCompleto,
        }),
      });

      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setErro(corpo?.erro || "Código inválido. Confira os dígitos e tente novamente.");
        return;
      }

      setEtapa(3);
    } catch (err) {
      console.error("Erro ao validar código:", err);
      setErro(MENSAGEM_ERRO_CONEXAO);
    } finally {
      setCarregando(false);
    }
  };

  const forca = avaliarForcaSenha(novaSenha);
  const senhasCoincidem = Boolean(novaSenha) && novaSenha === confirmarSenha;

  const redefinirSenha = async (e) => {
    e.preventDefault();
    setErro("");

    if (!forca.valida) {
      setErro("Atenda a todos os requisitos mínimos de segurança corporativa.");
      return;
    }
    if (!senhasCoincidem) {
      setErro("A confirmação da senha não coincide com a nova senha.");
      return;
    }

    setCarregando(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/recuperar-senha/redefinir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          codigo: codigoCompleto,
          novaSenha,
        }),
      });

      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setErro(corpo?.erro || "Não foi possível atualizar a senha.");
        return;
      }

      const usuarioAutenticado = corpo?.usuario;
      if (usuarioAutenticado?.id) {
        localStorage.setItem("usuarioLogado", JSON.stringify(usuarioAutenticado));
        const nivel = String(usuarioAutenticado.nivelAcesso || "").toUpperCase();
        if (nivel === "ADMIN" || nivel === "GESTOR" || nivel === "SUPER_ADMIN") {
          sessionStorage.setItem("remixeModoGestao", "1");
          window.dispatchEvent(new Event("remixe-auth-changed"));
          navigate("/creator");
        } else {
          sessionStorage.removeItem("remixeModoGestao");
          window.dispatchEvent(new Event("remixe-auth-changed"));
          navigate("/selecaoCurso");
        }
        return;
      }

      navigate("/login");
    } catch (err) {
      console.error("Erro ao redefinir senha:", err);
      setErro(MENSAGEM_ERRO_CONEXAO);
    } finally {
      setCarregando(false);
    }
  };

  if (etapa === 3) {
    return (
      <div className={Style.pageWrapper}>
        <div className={Style.step3Container}>
          <div className={Style.brandTopRow}>
            <img src={RemixeIcon} alt="REMIXE" />
            <p className={Style.brandTopName}>REMIXE</p>
          </div>

          <span className={Style.verifiedPill}>✓ Código Verificado com Sucesso •</span>

          <h1 className={Style.step3Title}>Defina sua nova senha</h1>
          <p className={Style.step3Sub}>
            Crie uma credencial robusta para proteger sua esteira de cursos, chaves corporativas e relatórios de time.
          </p>

          <form onSubmit={redefinirSenha} className={Style.resetCard}>
            {erro && (
              <div className={Style.alertError} role="alert">
                {erro}
              </div>
            )}

            <div className={Style.fieldGroup}>
              <div className={Style.fieldLabelRow}>
                <label htmlFor="rec-nova-senha" className={Style.fieldLabel}>
                  Nova Senha *
                </label>
                {novaSenha && (
                  <span className={`${Style.strengthBadge} ${forca.nivelClasse}`}>
                    FORÇA: {forca.rotulo} ({forca.percentual}%)
                  </span>
                )}
              </div>

              <div className={Style.inputShell}>
                <input
                  id="rec-nova-senha"
                  type={mostrarNovaSenha ? "text" : "password"}
                  className={Style.textInput}
                  placeholder="Digite sua nova senha"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className={Style.eyeBtn}
                  onClick={() => setMostrarNovaSenha((v) => !v)}
                  aria-label="Mostrar ou ocultar nova senha"
                >
                  <EyeIcon aberto={mostrarNovaSenha} />
                </button>
              </div>

              <div className={Style.strengthTrack}>
                <div
                  className={Style.strengthFill}
                  style={{
                    width: `${novaSenha ? forca.percentual : 0}%`,
                    backgroundColor: forca.cor,
                  }}
                />
              </div>
              <div className={Style.strengthMetaRow}>
                <span>Complexidade do algoritmo</span>
                <span className={novaSenha ? forca.nivelClasse : undefined}>
                  {novaSenha ? forca.statusComplexidade : "Aguardando"}
                </span>
              </div>
            </div>

            <div className={Style.reqBox}>
              <p className={Style.reqTitle}>REQUISITOS DE SEGURANÇA CORPORATIVA</p>
              <div className={Style.reqGrid}>
                <div className={`${Style.reqItem} ${forca.min8 ? Style.reqItemOk : ""}`}>
                  <span className={`${Style.reqCheckIcon} ${forca.min8 ? Style.reqCheckIconOk : ""}`}>
                    ✓
                  </span>
                  <span>Mínimo de 8 caracteres</span>
                </div>
                <div className={`${Style.reqItem} ${forca.maiusculaEMinuscula ? Style.reqItemOk : ""}`}>
                  <span className={`${Style.reqCheckIcon} ${forca.maiusculaEMinuscula ? Style.reqCheckIconOk : ""}`}>
                    ✓
                  </span>
                  <span>Maiúscula e minúscula</span>
                </div>
                <div className={`${Style.reqItem} ${forca.temNumero ? Style.reqItemOk : ""}`}>
                  <span className={`${Style.reqCheckIcon} ${forca.temNumero ? Style.reqCheckIconOk : ""}`}>
                    ✓
                  </span>
                  <span>Pelo menos um número</span>
                </div>
                <div className={`${Style.reqItem} ${forca.temSimbolo ? Style.reqItemOk : ""}`}>
                  <span className={`${Style.reqCheckIcon} ${forca.temSimbolo ? Style.reqCheckIconOk : ""}`}>
                    ✓
                  </span>
                  <span>Símbolo especial (!@#$%)</span>
                </div>
              </div>
            </div>

            <div className={Style.fieldGroup}>
              <div className={Style.fieldLabelRow}>
                <label htmlFor="rec-confirma-senha" className={Style.fieldLabel}>
                  Confirmar Nova Senha *
                </label>
                {confirmarSenha && (
                  <span className={senhasCoincidem ? Style.matchTextOk : Style.matchTextErr}>
                    {senhasCoincidem ? "✓ As senhas coincidem" : "As senhas não conferem"}
                  </span>
                )}
              </div>

              <div className={Style.inputShell}>
                <input
                  id="rec-confirma-senha"
                  type={mostrarConfirmacao ? "text" : "password"}
                  className={Style.textInput}
                  placeholder="Repita sua nova senha"
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className={Style.eyeBtn}
                  onClick={() => setMostrarConfirmacao((v) => !v)}
                  aria-label="Mostrar ou ocultar confirmação da senha"
                >
                  <EyeIcon aberto={mostrarConfirmacao} />
                </button>
              </div>
            </div>

            <div className={Style.securityNotice}>
              <span className={Style.securityNoticeIcon} aria-hidden="true">
                🛡️
              </span>
              <span>
                <strong>Aviso de Segurança:</strong> Ao redefinir sua senha, todas as outras sessões ativas (navegadores móveis, desktops e tokens API) serão desconectadas imediatamente.
              </span>
            </div>

            <button
              type="submit"
              className={`${Style.primaryBtn} ${Style.primaryBtnPill}`}
              disabled={carregando || !forca.valida || !senhasCoincidem}
            >
              <span>
                {carregando
                  ? "Atualizando senha..."
                  : "Atualizar Senha & Acessar Conta"}
              </span>
              <span aria-hidden="true">→</span>
            </button>

            <div style={{ textAlign: "center" }}>
              <Link to="/login" className={Style.backLink} style={{ marginTop: 0 }}>
                ← Cancelar e voltar ao Login
              </Link>
            </div>
          </form>

          <div className={Style.trustBarOutside}>
            <span>🔒 Criptografia AES-256</span>
            <span>•</span>
            <span>🛡️ Conformidade SOC2 &amp; LGPD</span>
            <span>•</span>
            <span>🔑 Verificação em 6 dígitos</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={Style.pageWrapper}>
      <div className={Style.authCard}>
        <span className={Style.protocolPill}>
          <span className={Style.protocolDot} aria-hidden="true" />
          <span>PROTOCOLO DE CONFIRMAÇÃO SEGURA</span>
        </span>

        <div className={Style.logoBox}>
          <img src={RemixeIcon} alt="REMIXE" />
        </div>

        {/* Stepper 1 Envio — 2 Validação — 3 Redefinição */}
        <div className={Style.stepperRow} aria-label="Etapas de recuperação de senha">
          <div
            className={`${Style.stepItem} ${
              etapa > 1 ? Style.stepItemDone : Style.stepItemActive
            }`}
          >
            <span
              className={`${Style.stepCircle} ${
                etapa > 1 ? Style.stepCircleDone : Style.stepCircleActive
              }`}
            >
              {etapa > 1 ? "✓" : "1"}
            </span>
            <span>Envio</span>
          </div>

          <span className={`${Style.stepLine} ${etapa > 1 ? Style.stepLineDone : ""}`} />

          <div
            className={`${Style.stepItem} ${
              etapa === 2 ? Style.stepItemActive : ""
            }`}
          >
            <span
              className={`${Style.stepCircle} ${
                etapa === 2 ? Style.stepCircleActive : ""
              }`}
            >
              2
            </span>
            <span>Validação</span>
          </div>

          <span className={Style.stepLine} />

          <div className={Style.stepItem}>
            <span className={Style.stepCircle}>3</span>
            <span>Redefinição</span>
          </div>
        </div>

        {etapa === 1 ? (
          <>
            <h1 className={Style.cardHeading}>Recupere seu acesso</h1>
            <p className={Style.cardSub}>
              Informe o seu e-mail corporativo para receber o código de verificação de 6 dígitos.
            </p>

            {erro && (
              <div className={Style.alertError} role="alert">
                {erro}
              </div>
            )}

            <form onSubmit={(e) => solicitarCodigo(e, false)} className={Style.stepForm}>
              <div className={Style.fieldGroup}>
                <label htmlFor="rec-email" className={Style.fieldLabel}>
                  E-mail corporativo
                </label>
                <input
                  id="rec-email"
                  type="email"
                  className={Style.textInput}
                  style={{ paddingRight: "14px" }}
                  placeholder="nome@suaempresa.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <button
                type="submit"
                className={Style.primaryBtn}
                disabled={carregando || !email.trim()}
              >
                <span>
                  {carregando ? "Enviando código..." : "Enviar Código de Verificação"}
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className={Style.cardHeading}>Verifique seu e-mail corporativo</h1>
            <p className={Style.cardSub}>
              Enviamos um código de segurança de 6 dígitos para o endereço confidencial:
            </p>

            <div className={Style.maskedEmailChip}>
              <span className={Style.maskedEmailAt}>@</span>
              <span>{emailMascarado || email}</span>
            </div>

            {erro && (
              <div className={Style.alertError} role="alert">
                {erro}
              </div>
            )}
            {avisoSucesso && (
              <div className={Style.alertInfo} role="status">
                {avisoSucesso}
              </div>
            )}

            {codigoDemo && (
              <div className={Style.demoOtpNotice}>
                <span>
                  Código gerado (ambiente local): <strong>{codigoDemo}</strong>
                </span>
                <button
                  type="button"
                  className={Style.demoFillBtn}
                  onClick={preencherCodigoDemo}
                >
                  Preencher
                </button>
              </div>
            )}

            <form onSubmit={validarCodigo} style={{ width: "100%" }}>
              <div className={Style.otpGrid} onPaste={aoColarCodigo}>
                {digitos.map((digito, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    aria-label={`Dígito ${idx + 1} do código`}
                    className={`${Style.otpInput} ${
                      digito ? Style.otpInputFilled : ""
                    }`}
                    value={digito}
                    onChange={(e) => aoAlterarDigito(idx, e.target.value)}
                    onKeyDown={(e) => aoTeclarDigito(idx, e)}
                  />
                ))}
              </div>

              <div className={Style.resendRow}>
                <span className={Style.timerText}>
                  🕒{" "}
                  {tempoReenvio > 0 ? (
                    <>
                      Reenviar código em{" "}
                      <span className={Style.timerHighlight}>
                        {formatarSegundos(tempoReenvio)}
                      </span>
                    </>
                  ) : (
                    <span>Pronto para reenviar código</span>
                  )}
                </span>

                <button
                  type="button"
                  className={Style.resendBtn}
                  onClick={() => solicitarCodigo(null, true)}
                  disabled={carregando || tempoReenvio > 0}
                >
                  <span>Reenviar Código</span>
                  <span aria-hidden="true">↻</span>
                </button>
              </div>

              <button
                type="submit"
                className={Style.primaryBtn}
                disabled={carregando || codigoCompleto.length < TOTAL_DIGITOS}
              >
                <span>
                  {carregando ? "Validando..." : "Validar Código & Prosseguir"}
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div className={Style.supportBox}>
              <span className={Style.supportIcon} aria-hidden="true">
                🛡️
              </span>
              <div>
                <p className={Style.supportText}>
                  Não tem acesso a este e-mail institucional?
                </p>
                <button
                  type="button"
                  className={Style.supportBtn}
                  onClick={() => setMostrarAjudaTi((v) => !v)}
                >
                  Falar com o administrador de TI da empresa ↗
                </button>
                {mostrarAjudaTi && (
                  <p className={Style.supportDetail}>
                    Solicite ao administrador da sua empresa no painel{" "}
                    <strong>Funcionários</strong> a atualização do seu e-mail ou
                    confirme outro endereço corporativo clicando em{" "}
                    <button
                      type="button"
                      className={Style.supportBtn}
                      onClick={() => {
                        setEtapa(1);
                        setErro("");
                        setAvisoSucesso("");
                      }}
                    >
                      alterar e-mail informado
                    </button>
                    .
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        <Link to="/login" className={Style.backLink}>
          ← Voltar para a tela de login
        </Link>

        <div className={Style.cardTrustFooter}>
          <span>🔒 CRIPTOGRAFIA 256-BIT</span>
          <span>•</span>
          <span>🛡️ SOC2 TYPE II</span>
        </div>
      </div>
    </div>
  );
}

export default RecuperarSenha;
