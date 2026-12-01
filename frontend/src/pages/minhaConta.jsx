import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import Style from "../components/css/minhaConta.module.css";
import { lerUsuarioLogado, normalizarNivelAcesso } from "../utils/progressoCurso";
import {
  ROTULOS_DEPARTAMENTO,
  formatarTelefone,
  obterIniciais,
  avaliarRequisitosSenhaCorporativa,
} from "../utils/usuarioUtils";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";

function redimensionarAvatarBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const tamanho = 240;
        const canvas = document.createElement("canvas");
        canvas.width = tamanho;
        canvas.height = tamanho;
        const ctx = canvas.getContext("2d");
        const menorLado = Math.min(img.width, img.height);
        const sx = (img.width - menorLado) / 2;
        const sy = (img.height - menorLado) / 2;
        ctx.drawImage(img, sx, sy, menorLado, menorLado, 0, 0, tamanho, tamanho);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(arquivo);
  });
}

function MinhaConta() {
  const [usuario, setUsuario] = useState(lerUsuarioLogado);

  // Dados do Perfil
  const [nome, setNome] = useState(() => usuario?.nome || "");
  const [email, setEmail] = useState(() => usuario?.email || "");
  const [telefone, setTelefone] = useState(() => usuario?.telefone || "");
  const [fotoPerfil, setFotoPerfil] = useState(
    () => usuario?.fotoPerfil || usuario?.avatarUrl || ""
  );
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState("");
  const [sucessoPerfil, setSucessoPerfil] = useState("");

  // Alteração de Senha
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState("");
  const [mostrarSenhaAtual, setMostrarSenhaAtual] = useState(false);
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [erroSenha, setErroSenha] = useState("");
  const [sucessoSenha, setSucessoSenha] = useState("");

  // Gestão da Empresa e Plano Corporativo (Super Admin / Admin)
  const nivelUsuario = normalizarNivelAcesso(usuario);
  const podeGerenciarEmpresa =
    nivelUsuario === "SUPER_ADMIN" || nivelUsuario === "ADMIN";
  const [empNomeFantasia, setEmpNomeFantasia] = useState(
    () => usuario?.empresa?.nomeFantasia || usuario?.empresa?.razaoSocial || ""
  );
  const [empRazaoSocial, setEmpRazaoSocial] = useState(
    () => usuario?.empresa?.razaoSocial || ""
  );
  const [empDominio, setEmpDominio] = useState(
    () => usuario?.empresa?.dominio || ""
  );
  const [empSetor, setEmpSetor] = useState(
    () => usuario?.empresa?.setor || "Tecnologia e Software (SaaS)"
  );
  const [empTamanho, setEmpTamanho] = useState(
    () => usuario?.empresa?.tamanho || "101 a 500 colaboradores"
  );
  const [empPlano, setEmpPlano] = useState(
    () => usuario?.empresa?.plano || "CORPORATE"
  );
  const [salvandoEmpresa, setSalvandoEmpresa] = useState(false);
  const [erroEmpresa, setErroEmpresa] = useState("");
  const [sucessoEmpresa, setSucessoEmpresa] = useState("");

  const forcaNovaSenha = (() => {
    const s = String(novaSenha || "");
    if (!s) return null;
    let pts = 0;
    if (s.length >= 8) pts += 1;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) pts += 1;
    if (/\d/.test(s)) pts += 1;
    if (/[^A-Za-z0-9]/.test(s)) pts += 1;
    if (pts <= 1) return { rotulo: "Fraca", cor: "#EF4444", pct: 28 };
    if (pts <= 3) return { rotulo: "Média", cor: "#F59E0B", pct: 66 };
    return { rotulo: "Forte", cor: "#8B5CF6", pct: 100 };
  })();

  if (!usuario) {
    return (
      <div className={Style.pageWrapper}>
        <Header />
        <section className={Style.topBanner}>
          <div>
            <h1 className={Style.title}>Faça login para acessar sua conta</h1>
            <p className={Style.subtitle}>
              Entre com seu e-mail corporativo para gerenciar seus dados e senha.
            </p>
          </div>
          <Link
            to="/login"
            className={Style.btnPrimary}
            style={{
              display: "inline-flex",
              alignItems: "center",
              textDecoration: "none",
            }}
          >
            Ir para Login
          </Link>
        </section>
        <Footer />
      </div>
    );
  }

  const aoSelecionarFoto = async (e) => {
    const arq = e.target.files?.[0];
    if (!arq) return;
    setErroPerfil("");
    setSucessoPerfil("");
    try {
      const base64 = await redimensionarAvatarBase64(arq);
      setFotoPerfil(base64);
      setSucessoPerfil(
        "Foto carregada! Clique em 'Salvar Alterações' para atualizar seu perfil."
      );
    } catch {
      setErroPerfil("Não foi possível processar a imagem selecionada.");
    }
  };

  const salvarPerfil = async (e) => {
    e.preventDefault();
    setErroPerfil("");
    setSucessoPerfil("");

    if (nome.trim().length < 3) {
      setErroPerfil("O nome deve ter pelo menos 3 caracteres.");
      return;
    }
    if (!email.trim()) {
      setErroPerfil("O e-mail corporativo é obrigatório.");
      return;
    }

    setSalvandoPerfil(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/${usuario.id}/perfil`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          telefone: telefone.trim() || null,
          fotoPerfil: fotoPerfil || "",
        }),
      });

      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(corpo?.erro || "Não foi possível atualizar seu perfil.");
      }

      const usuarioAtualizado = {
        ...corpo,
        token: corpo.token || usuario.token,
      };
      localStorage.setItem("usuarioLogado", JSON.stringify(usuarioAtualizado));
      setUsuario(usuarioAtualizado);
      window.dispatchEvent(new Event("remixe-auth-changed"));
      setSucessoPerfil("Seus dados e foto de perfil foram salvos no banco!");
    } catch (err) {
      console.error("Erro ao atualizar perfil:", err);
      setErroPerfil(err.message || MENSAGEM_ERRO_CONEXAO);
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const alterarSenha = async (e) => {
    e.preventDefault();
    setErroSenha("");
    setSucessoSenha("");

    if (!senhaAtual) {
      setErroSenha("Informe sua senha atual.");
      return;
    }
    const check = avaliarRequisitosSenhaCorporativa(novaSenha);
    if (!check.valida) {
      setErroSenha(check.mensagemErro);
      return;
    }
    if (novaSenha !== confirmarNovaSenha) {
      setErroSenha("A confirmação da nova senha não confere.");
      return;
    }

    setSalvandoSenha(true);
    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/${usuario.id}/senha`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAtual, novaSenha }),
      });

      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(
          corpo?.erro ||
            corpo?.errors?.[0]?.defaultMessage ||
            "Não foi possível alterar a senha."
        );
      }

      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarNovaSenha("");
      setSucessoSenha("Senha corporativa alterada com sucesso!");
    } catch (err) {
      console.error("Erro ao alterar senha:", err);
      setErroSenha(err.message || MENSAGEM_ERRO_CONEXAO);
    } finally {
      setSalvandoSenha(false);
    }
  };

  const salvarEmpresaEPlano = async (e) => {
    e.preventDefault();
    if (!usuario?.empresa?.id) return;
    setErroEmpresa("");
    setSucessoEmpresa("");
    setSalvandoEmpresa(true);

    try {
      const empId = usuario.empresa.id;
      const respDados = await fetch(`${URL_BACKEND}/empresas/${empId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razaoSocial: empRazaoSocial.trim() || empNomeFantasia.trim(),
          nomeFantasia: empNomeFantasia.trim() || empRazaoSocial.trim(),
          dominio: empDominio.trim().toLowerCase(),
          setor: empSetor,
          tamanho: empTamanho,
        }),
      });
      if (!respDados.ok) {
        throw new Error("Não foi possível atualizar os dados da empresa.");
      }

      const respPlano = await fetch(
        `${URL_BACKEND}/empresas/${empId}/plano?novoPlano=${encodeURIComponent(empPlano)}`,
        { method: "PATCH" }
      );
      if (!respPlano.ok) {
        throw new Error("Não foi possível atualizar o plano corporativo.");
      }

      const empresaAtualizada = await respPlano.json();
      const novoUsuario = {
        ...usuario,
        empresa: empresaAtualizada,
      };
      localStorage.setItem("usuarioLogado", JSON.stringify(novoUsuario));
      setUsuario(novoUsuario);
      window.dispatchEvent(new Event("remixe-auth-changed"));
      setSucessoEmpresa(
        `Organização e plano ${empresaAtualizada.plano} (${empresaAtualizada.limiteUsuarios} licenças) atualizados com sucesso!`
      );
    } catch (err) {
      setErroEmpresa(err.message || MENSAGEM_ERRO_CONEXAO);
    } finally {
      setSalvandoEmpresa(false);
    }
  };

  const nomeEmpresa =
    usuario?.empresa?.nomeFantasia ||
    usuario?.empresa?.razaoSocial ||
    "Organização REMIXE";

  return (
    <div className={Style.pageWrapper}>
      <Header />

      <section className={Style.topBanner}>
        <div className={Style.identityRow}>
          <div
            className={Style.avatarBig}
            style={{ overflow: "hidden", position: "relative" }}
          >
            {fotoPerfil ? (
              <img
                src={fotoPerfil}
                alt={usuario.nome}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              obterIniciais(usuario.nome)
            )}
          </div>
          <div>
            <h1 className={Style.title}>{usuario.nome}</h1>
            <p className={Style.subtitle}>
              {usuario.email} • {nomeEmpresa}
            </p>
            <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "999px",
                  background: "rgba(255,255,255,0.16)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  color: "#FFFFFF",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <span>📷 Alterar Foto de Perfil</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={aoSelecionarFoto}
                  hidden
                />
              </label>
              {fotoPerfil && (
                <button
                  type="button"
                  onClick={() => {
                    setFotoPerfil("");
                    setSucessoPerfil(
                      "Foto removida. Clique em 'Salvar Alterações' para confirmar."
                    );
                  }}
                  style={{
                    padding: "5px 11px",
                    borderRadius: "999px",
                    background: "rgba(239, 68, 68, 0.22)",
                    border: "1px solid rgba(252, 165, 165, 0.4)",
                    color: "#FECACA",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Remover Foto
                </button>
              )}
            </div>
          </div>
        </div>

        <div className={Style.metaBadges}>
          <span className={`${Style.metaPill} ${Style.metaPillGreen}`}>
            {usuario.nivelAcesso || "ALUNO"}
          </span>
          <span className={Style.metaPill}>
            {ROTULOS_DEPARTAMENTO[usuario.departamento] || usuario.departamento}
          </span>
          {usuario.cargo && <span className={Style.metaPill}>{usuario.cargo}</span>}
        </div>
      </section>

      <div className={Style.contentGrid}>
        {/* Card 1: Dados Pessoais & Corporativos */}
        <section className={Style.card}>
          <h2 className={Style.cardTitle}>Meus Dados</h2>

          <div className={Style.readOnlyGrid}>
            <div>
              <p className={Style.roLabel}>Empresa</p>
              <p className={Style.roValue}>{nomeEmpresa}</p>
            </div>
            <div>
              <p className={Style.roLabel}>Departamento</p>
              <p className={Style.roValue}>
                {ROTULOS_DEPARTAMENTO[usuario.departamento] || usuario.departamento}
              </p>
            </div>
            <div>
              <p className={Style.roLabel}>CPF</p>
              <p className={Style.roValue}>{usuario.cpf || "Não informado"}</p>
            </div>
            <div>
              <p className={Style.roLabel}>Matrícula</p>
              <p className={Style.roValue}>{usuario.matricula || "Não informada"}</p>
            </div>
          </div>

          <form onSubmit={salvarPerfil} className={Style.form}>
            {erroPerfil && <div className={Style.alertError}>{erroPerfil}</div>}
            {sucessoPerfil && <div className={Style.alertSuccess}>{sucessoPerfil}</div>}

            <div className={Style.field}>
              <label htmlFor="conta-nome" className={Style.label}>
                Nome Completo *
              </label>
              <input
                id="conta-nome"
                type="text"
                className={Style.input}
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value);
                  if (sucessoPerfil) setSucessoPerfil("");
                  if (erroPerfil) setErroPerfil("");
                }}
                required
              />
            </div>

            <div className={Style.field}>
              <label htmlFor="conta-email" className={Style.label}>
                E-mail Corporativo *
              </label>
              <input
                id="conta-email"
                type="email"
                className={Style.input}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (sucessoPerfil) setSucessoPerfil("");
                  if (erroPerfil) setErroPerfil("");
                }}
                required
              />
            </div>

            <div className={Style.field}>
              <label htmlFor="conta-tel" className={Style.label}>
                Telefone / WhatsApp
              </label>
              <input
                id="conta-tel"
                type="tel"
                className={Style.input}
                placeholder="(11) 98765-4321"
                value={telefone}
                onChange={(e) => {
                  setTelefone(formatarTelefone(e.target.value));
                  if (sucessoPerfil) setSucessoPerfil("");
                  if (erroPerfil) setErroPerfil("");
                }}
                maxLength={15}
              />
            </div>

            <button
              type="submit"
              className={Style.btnPrimary}
              disabled={salvandoPerfil}
            >
              {salvandoPerfil ? "Salvando..." : "Salvar Alterações"}
            </button>
          </form>
        </section>

        {/* Card 2: Alterar Senha */}
        <section className={Style.card}>
          <h2 className={`${Style.cardTitle} ${Style.cardTitleBlue}`}>
            Segurança e Senha
          </h2>

          <form onSubmit={alterarSenha} className={Style.form}>
            {erroSenha && <div className={Style.alertError}>{erroSenha}</div>}
            {sucessoSenha && <div className={Style.alertSuccess}>{sucessoSenha}</div>}

            <div className={Style.field}>
              <label htmlFor="senha-atual" className={Style.label}>
                Senha Atual *
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="senha-atual"
                  type={mostrarSenhaAtual ? "text" : "password"}
                  className={Style.input}
                  value={senhaAtual}
                  onChange={(e) => {
                    setSenhaAtual(e.target.value);
                    if (sucessoSenha) setSucessoSenha("");
                    if (erroSenha) setErroSenha("");
                  }}
                  autoComplete="current-password"
                  style={{ width: "100%", paddingRight: "70px" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenhaAtual((v) => !v)}
                  aria-label={mostrarSenhaAtual ? "Ocultar senha atual" : "Mostrar senha atual"}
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
                  {mostrarSenhaAtual ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </div>

            <div className={Style.field}>
              <label htmlFor="nova-senha" className={Style.label}>
                Nova Senha (8+ caracteres, maiúscula, minúscula, número e símbolo) *
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="nova-senha"
                  type={mostrarNovaSenha ? "text" : "password"}
                  className={Style.input}
                  value={novaSenha}
                  onChange={(e) => {
                    setNovaSenha(e.target.value);
                    if (sucessoSenha) setSucessoSenha("");
                    if (erroSenha) setErroSenha("");
                  }}
                  autoComplete="new-password"
                  minLength={8}
                  style={{ width: "100%", paddingRight: "70px" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarNovaSenha((v) => !v)}
                  aria-label={mostrarNovaSenha ? "Ocultar nova senha" : "Mostrar nova senha"}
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
                  {mostrarNovaSenha ? "Ocultar" : "Mostrar"}
                </button>
              </div>
              {forcaNovaSenha && (
                <div style={{ marginTop: "6px" }}>
                  <div
                    style={{
                      width: "100%",
                      height: "5px",
                      borderRadius: "999px",
                      backgroundColor: "var(--rx-bg-muted)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${forcaNovaSenha.pct}%`,
                        height: "100%",
                        backgroundColor: forcaNovaSenha.cor,
                        transition: "width 0.2s ease",
                      }}
                    />
                  </div>
                  <span style={{ fontSize: "0.75rem", fontWeight: "700", color: forcaNovaSenha.cor }}>
                    Força da senha: {forcaNovaSenha.rotulo}
                  </span>
                </div>
              )}
            </div>

            <div className={Style.field}>
              <label htmlFor="confirma-nova-senha" className={Style.label}>
                Confirmar Nova Senha *
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="confirma-nova-senha"
                  type={mostrarConfirmarSenha ? "text" : "password"}
                  className={Style.input}
                  value={confirmarNovaSenha}
                  onChange={(e) => {
                    setConfirmarNovaSenha(e.target.value);
                    if (sucessoSenha) setSucessoSenha("");
                    if (erroSenha) setErroSenha("");
                  }}
                  autoComplete="new-password"
                  minLength={8}
                  style={{ width: "100%", paddingRight: "70px" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarConfirmarSenha((v) => !v)}
                  aria-label={mostrarConfirmarSenha ? "Ocultar confirmação de senha" : "Mostrar confirmação de senha"}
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
                  {mostrarConfirmarSenha ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={Style.btnBlue}
              disabled={salvandoSenha}
            >
              {salvandoSenha ? "Atualizando..." : "Atualizar Senha"}
            </button>
          </form>
        </section>

        {/* Card 3: Gestão da Organização & Plano Corporativo (Super Admin / Admin) */}
        {podeGerenciarEmpresa && usuario?.empresa?.id && (
          <section className={Style.card} style={{ gridColumn: "1 / -1" }}>
            <h2 className={Style.cardTitle}>
              Dados da Organização &amp; Plano Corporativo ({usuario.empresa.limiteUsuarios || 100} licenças)
            </h2>

            <form onSubmit={salvarEmpresaEPlano} className={Style.form}>
              {erroEmpresa && <div className={Style.alertError}>{erroEmpresa}</div>}
              {sucessoEmpresa && <div className={Style.alertSuccess}>{sucessoEmpresa}</div>}

              <div className={Style.readOnlyGrid}>
                <div className={Style.field}>
                  <label htmlFor="emp-fantasia" className={Style.label}>
                    Nome Fantasia *
                  </label>
                  <input
                    id="emp-fantasia"
                    type="text"
                    className={Style.input}
                    value={empNomeFantasia}
                    onChange={(e) => setEmpNomeFantasia(e.target.value)}
                    required
                  />
                </div>

                <div className={Style.field}>
                  <label htmlFor="emp-razao" className={Style.label}>
                    Razão Social *
                  </label>
                  <input
                    id="emp-razao"
                    type="text"
                    className={Style.input}
                    value={empRazaoSocial}
                    onChange={(e) => setEmpRazaoSocial(e.target.value)}
                    required
                  />
                </div>

                <div className={Style.field}>
                  <label htmlFor="emp-dominio" className={Style.label}>
                    Domínio Corporativo
                  </label>
                  <input
                    id="emp-dominio"
                    type="text"
                    className={Style.input}
                    placeholder="suaempresa.com.br"
                    value={empDominio}
                    onChange={(e) => setEmpDominio(e.target.value)}
                  />
                </div>

                <div className={Style.field}>
                  <label htmlFor="emp-setor" className={Style.label}>
                    Setor Principal
                  </label>
                  <input
                    id="emp-setor"
                    type="text"
                    className={Style.input}
                    value={empSetor}
                    onChange={(e) => setEmpSetor(e.target.value)}
                  />
                </div>

                <div className={Style.field}>
                  <label htmlFor="emp-tamanho" className={Style.label}>
                    Porte da Empresa
                  </label>
                  <input
                    id="emp-tamanho"
                    type="text"
                    className={Style.input}
                    value={empTamanho}
                    onChange={(e) => setEmpTamanho(e.target.value)}
                  />
                </div>

                <div className={Style.field}>
                  <label htmlFor="emp-plano" className={Style.label}>
                    Plano Corporativo &amp; Limite de Licenças
                  </label>
                  <select
                    id="emp-plano"
                    className={Style.input}
                    value={empPlano}
                    onChange={(e) => setEmpPlano(e.target.value)}
                  >
                    <option value="STARTER">STARTER (Até 100 colaboradores)</option>
                    <option value="CORPORATE">CORPORATE (Até 1.000 colaboradores)</option>
                    <option value="ENTERPRISE">ENTERPRISE (Até 10.000 colaboradores)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className={Style.btnPrimary}
                disabled={salvandoEmpresa}
              >
                {salvandoEmpresa
                  ? "Salvando Organização..."
                  : "Salvar Organização & Plano Corporativo"}
              </button>
            </form>
          </section>
        )}
      </div>

      <Footer />
    </div>
  );
}

export default MinhaConta;
