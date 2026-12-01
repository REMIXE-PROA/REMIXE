import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import Header from "../components/header.jsx";
import ConfirmDialogModal from "../components/ConfirmDialogModal.jsx";
import Style from "../components/css/cadastroFuncionario.module.css";
import {
  DEPARTAMENTOS,
  ROTULOS_DEPARTAMENTO,
  NIVEIS_ACESSO,
  obterIniciais,
} from "../utils/usuarioUtils";
import { pluralizar } from "../utils/certificadosApi";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";

function lerUsuarioLogado() {
  try {
    const salvo =
      localStorage.getItem("usuarioLogado") ||
      localStorage.getItem("remixe_usuario");
    return salvo ? JSON.parse(salvo) : null;
  } catch {
    return null;
  }
}

function formatarDataBr(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("pt-BR");
}

function CadastroFuncionario() {
  const [usuarioLogado] = useState(lerUsuarioLogado);
  const ehSuperAdmin =
    String(usuarioLogado?.nivelAcesso || "").toUpperCase() === "SUPER_ADMIN";
  const empresaLogadaId = usuarioLogado?.empresa?.id || null;

  const [usuarios, setUsuarios] = useState([]);
  const [empresaAtual, setEmpresaAtual] = useState(usuarioLogado?.empresa || null);
  const [carregando, setCarregando] = useState(true);
  const [processandoId, setProcessandoId] = useState(null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  // Ajustes opcionais por solicitação pendente antes de aprovar
  const [ajustesPorId, setAjustesPorId] = useState({});

  // Filtros dos colaboradores ativos
  const [busca, setBusca] = useState("");
  const [filtroDept, setFiltroDept] = useState("TODOS");
  const [filtroNivel, setFiltroNivel] = useState("TODOS");
  const [editandoAtivoId, setEditandoAtivoId] = useState(null);
  const [acaoConfirmacao, setAcaoConfirmacao] = useState(null);

  const buscarDados = useCallback(async () => {
    const endpointUsuarios = empresaLogadaId
      ? `${URL_BACKEND}/usuarios/empresa/${empresaLogadaId}`
      : `${URL_BACKEND}/usuarios`;

    const resultado = { usuarios: [], empresa: usuarioLogado?.empresa || null, erro: "" };
    try {
      const [rUsr, rEmp] = await Promise.allSettled([
        fetch(endpointUsuarios),
        fetch(`${URL_BACKEND}/empresas`),
      ]);

      if (rUsr.status === "fulfilled" && rUsr.value.ok) {
        const lista = await rUsr.value.json();
        resultado.usuarios = Array.isArray(lista) ? lista : [];
      } else {
        resultado.erro = "Não foi possível carregar os colaboradores do servidor.";
      }

      if (rEmp.status === "fulfilled" && rEmp.value.ok) {
        const listaEmp = await rEmp.value.json();
        if (Array.isArray(listaEmp) && listaEmp.length > 0) {
          resultado.empresa = empresaLogadaId
            ? listaEmp.find((e) => e.id === empresaLogadaId) || listaEmp[0]
            : listaEmp[0];
        }
      }
    } catch (e) {
      console.error("Erro ao carregar equipe:", e);
      resultado.erro = MENSAGEM_ERRO_CONEXAO;
    }
    return resultado;
  }, [empresaLogadaId, usuarioLogado]);

  const aplicarDados = useCallback(({ usuarios: listaUsr, empresa, erro: err }) => {
    setUsuarios(listaUsr);
    setEmpresaAtual(empresa);
    setErro(err);
    setCarregando(false);
  }, []);

  useEffect(() => {
    let cancelado = false;
    buscarDados().then((dados) => {
      if (!cancelado) {
        aplicarDados(dados);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [buscarDados, aplicarDados]);

  const pendentes = useMemo(
    () => usuarios.filter((u) => u?.ativo === false),
    [usuarios]
  );

  const ativosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (u?.ativo === false) return false;
      if (filtroDept !== "TODOS" && u?.departamento !== filtroDept) return false;
      if (filtroNivel !== "TODOS" && String(u?.nivelAcesso || "ALUNO").toUpperCase() !== filtroNivel) {
        return false;
      }
      if (!termo) return true;
      return [u.nome, u.email, u.cargo, u.matricula, u.cpf, u.departamento, u.nivelAcesso]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(termo);
    });
  }, [usuarios, busca, filtroDept, filtroNivel]);

  const totalAtivos = useMemo(
    () => usuarios.filter((u) => u?.ativo !== false).length,
    [usuarios]
  );

  const limitePlano = Number(empresaAtual?.limiteUsuarios) || 100;
  const percentualLicencas =
    limitePlano > 0 ? Math.min(100, Math.round((totalAtivos / limitePlano) * 100)) : 0;

  const niveisPermitidos = useMemo(() => {
    if (ehSuperAdmin) return NIVEIS_ACESSO;
    return NIVEIS_ACESSO.filter((n) => n.valor !== "SUPER_ADMIN");
  }, [ehSuperAdmin]);

  const obterAjuste = (user) => {
    const salvo = ajustesPorId[user.id] || {};
    return {
      departamento: salvo.departamento || user.departamento || "TI",
      nivelAcesso: salvo.nivelAcesso || user.nivelAcesso || "ALUNO",
    };
  };

  const alterarAjuste = (userId, campo, valor) => {
    setAjustesPorId((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [campo]: valor,
      },
    }));
  };

  const aprovarFuncionario = async (user) => {
    setErro("");
    setSucesso("");
    setProcessandoId(user.id);
    const ajuste = obterAjuste(user);

    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/${user.id}/aprovar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departamento: ajuste.departamento,
          nivelAcesso: ajuste.nivelAcesso,
          cargo: user.cargo || null,
          matricula: user.matricula || null,
        }),
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.erro || `Erro HTTP ${resp.status}`);
      }

      const aprovado = await resp.json();
      setUsuarios((atual) =>
        atual.map((u) => (u.id === user.id ? aprovado : u))
      );
      setSucesso(
        `Acesso aprovado para ${aprovado.nome} (${ROTULOS_DEPARTAMENTO[aprovado.departamento] || aprovado.departamento}).`
      );
    } catch (err) {
      console.error("Erro ao aprovar funcionário:", err);
      setErro(err.message || "Não foi possível aprovar o funcionário.");
    } finally {
      setProcessandoId(null);
    }
  };

  const recusarSolicitacao = (user) => {
    setAcaoConfirmacao({ tipo: "recusar", user });
  };

  const inativarFuncionario = (user) => {
    setAcaoConfirmacao({ tipo: "inativar", user });
  };

  const executarAcaoConfirmada = async () => {
    if (!acaoConfirmacao?.user) return;
    const { tipo, user } = acaoConfirmacao;
    setErro("");
    setSucesso("");
    setProcessandoId(user.id);

    try {
      if (tipo === "recusar") {
        const resp = await fetch(`${URL_BACKEND}/usuarios/${user.id}`, {
          method: "DELETE",
        });
        if (!resp.ok) {
          throw new Error(`Erro HTTP ${resp.status}`);
        }
        setUsuarios((atual) => atual.filter((u) => u.id !== user.id));
        setSucesso(`Solicitação de "${user.nome}" recusada e removida.`);
      } else if (tipo === "inativar") {
        const resp = await fetch(`${URL_BACKEND}/usuarios/${user.id}/inativar`, {
          method: "PATCH",
        });
        if (!resp.ok) {
          throw new Error(`Erro HTTP ${resp.status}`);
        }
        const atualizado = await resp.json();
        setUsuarios((atual) =>
          atual.map((u) => (u.id === user.id ? atualizado : u))
        );
        setSucesso(`Acesso de "${user.nome}" movido para inativo.`);
      }
      setAcaoConfirmacao(null);
    } catch (err) {
      console.error("Erro ao processar ação:", err);
      setErro(
        tipo === "recusar"
          ? "Não foi possível recusar a solicitação."
          : "Não foi possível inativar o usuário."
      );
    } finally {
      setProcessandoId(null);
    }
  };

  const salvarEdicaoAtivo = async (user) => {
    setErro("");
    setSucesso("");
    setProcessandoId(user.id);
    const ajuste = obterAjuste(user);

    try {
      const resp = await fetch(`${URL_BACKEND}/usuarios/${user.id}/aprovar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departamento: ajuste.departamento,
          nivelAcesso: ajuste.nivelAcesso,
          cargo: user.cargo || null,
          matricula: user.matricula || null,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.erro || `Erro HTTP ${resp.status}`);
      }
      const atualizado = await resp.json();
      setUsuarios((atual) =>
        atual.map((u) => (u.id === user.id ? atualizado : u))
      );
      setEditandoAtivoId(null);
      setSucesso(
        `Perfil de "${atualizado.nome}" atualizado (${ROTULOS_DEPARTAMENTO[atualizado.departamento] || atualizado.departamento} • ${atualizado.nivelAcesso}).`
      );
    } catch (err) {
      console.error("Erro ao atualizar colaborador:", err);
      setErro(err.message || "Não foi possível atualizar o colaborador.");
    } finally {
      setProcessandoId(null);
    }
  };

  return (
    <div className={Style.pageWrapper}>
      <Header />

      <section className={Style.topBanner}>
        <div className={Style.bannerText}>
          <div className={Style.breadcrumb}>
            <Link to="/creator" className={Style.breadcrumbLink}>
              Painel Gestor
            </Link>
            <span>›</span>
            <span>Aprovação de Funcionários</span>
          </div>
          <h1 className={Style.pageTitle}>Aprovação e Gestão de Equipe (Super Admin)</h1>
          <p className={Style.pageSubtitle}>
            Área exclusiva de quem cadastrou a empresa: aprove ou recuse novos acessos e defina ou altere o nível de acesso (Aluno, Gestor, Admin ou Super Admin) de cada colaborador.
          </p>
        </div>

        <div className={Style.bannerRight}>
          <div
            className={`${Style.pendingCounterBox} ${
              pendentes.length === 0 ? Style.pendingCounterBoxClean : ""
            }`}
          >
            <span className={Style.pendingCounterNum}>{pendentes.length}</span>
            <span className={Style.pendingCounterLabel}>
              {pendentes.length === 1
                ? "Solicitação pendente"
                : "Solicitações pendentes"}
            </span>
          </div>

          <div className={Style.capacityBox}>
            <div className={Style.capacityTop}>
              <span>{empresaAtual?.nomeFantasia || "Organização"}</span>
              <span className={Style.capacityBadge}>
                Plano {empresaAtual?.plano || "CORPORATE"}
              </span>
            </div>
            <div className={Style.capacityTrack}>
              <div
                className={Style.capacityFill}
                style={{ width: `${Math.max(4, percentualLicencas)}%` }}
              />
            </div>
            <span className={Style.hintText}>
              {totalAtivos} de {pluralizar(limitePlano, "colaborador ativo", "colaboradores ativos")}
            </span>
          </div>
        </div>
      </section>

      {/* Seção 1: Solicitações Pendentes */}
      <section className={Style.sectionCard}>
        <div className={Style.sectionHeader}>
          <div>
            <h2 className={Style.sectionTitleAmber}>
              Aguardando Aprovação ({pendentes.length})
            </h2>
            <p className={Style.sectionSub}>
              Novos colaboradores que solicitaram acesso via autocadastro
            </p>
          </div>
        </div>

        <div className={Style.infoBanner}>
          <span>
            Novos funcionários devem se cadastrar sozinhos na aba{" "}
            <strong>Cadastre-se</strong> na página de Login.
          </span>
          <Link to="/login?modo=cadastro" className={Style.linkAutocadastro}>
            Abrir tela de autocadastro ➔
          </Link>
        </div>

        {erro && <div className={Style.alertError}>{erro}</div>}
        {sucesso && <div className={Style.alertSuccess}>{sucesso}</div>}

        {carregando ? (
          <div className={Style.emptyBox}>Carregando solicitações...</div>
        ) : pendentes.length === 0 ? (
          <div className={Style.emptyBox}>
            Nenhuma solicitação pendente no momento. Quando um colaborador se cadastrar na tela de login, ele aparecerá aqui para sua aprovação.
          </div>
        ) : (
          <div className={Style.pendingList}>
            {pendentes.map((u) => {
              const ajuste = obterAjuste(u);
              const ocupado = processandoId === u.id;
              return (
                <article key={u.id} className={Style.pendingItem}>
                  <div className={Style.userBlock}>
                    <div className={Style.avatarPending}>{obterIniciais(u.nome)}</div>
                    <div className={Style.userDetails}>
                      <div className={Style.userNameRow}>
                        <h3 className={Style.userName}>{u.nome}</h3>
                        <span className={Style.pendingPill}>Pendente</span>
                        {u.dataCriacao && (
                          <span className={Style.hintText}>
                            Solicitado em {formatarDataBr(u.dataCriacao)}
                          </span>
                        )}
                      </div>
                      <p className={Style.userEmail}>{u.email}</p>
                      <div className={Style.metaChips}>
                        {u.empresa?.nomeFantasia && (
                          <span className={Style.metaChip}>
                            Empresa: {u.empresa.nomeFantasia}
                          </span>
                        )}
                        {u.cargo && (
                          <span className={Style.metaChip}>Cargo: {u.cargo}</span>
                        )}
                        {u.matricula && (
                          <span className={Style.metaChip}>Mat: {u.matricula}</span>
                        )}
                        {u.cpf && (
                          <span className={Style.metaChip}>CPF: {u.cpf}</span>
                        )}
                        {u.telefone && (
                          <span className={Style.metaChip}>Tel: {u.telefone}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={Style.approvalControls}>
                    <div className={Style.miniField}>
                      <label htmlFor={`dept-${u.id}`} className={Style.miniLabel}>
                        Departamento
                      </label>
                      <select
                        id={`dept-${u.id}`}
                        className={Style.miniSelect}
                        value={ajuste.departamento}
                        onChange={(e) =>
                          alterarAjuste(u.id, "departamento", e.target.value)
                        }
                        disabled={ocupado}
                      >
                        {DEPARTAMENTOS.map((dept) => (
                          <option key={dept} value={dept}>
                            {ROTULOS_DEPARTAMENTO[dept] || dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={Style.miniField}>
                      <label htmlFor={`nivel-${u.id}`} className={Style.miniLabel}>
                        Nível ao aprovar
                      </label>
                      <select
                        id={`nivel-${u.id}`}
                        className={Style.miniSelect}
                        value={ajuste.nivelAcesso}
                        onChange={(e) =>
                          alterarAjuste(u.id, "nivelAcesso", e.target.value)
                        }
                        disabled={ocupado}
                      >
                        {niveisPermitidos.map((n) => (
                          <option key={n.valor} value={n.valor}>
                            {n.rotulo}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className={Style.btnApprove}
                      onClick={() => aprovarFuncionario(u)}
                      disabled={ocupado}
                    >
                      {ocupado ? "Salvando..." : "✓ Aprovar"}
                    </button>

                    <button
                      type="button"
                      className={Style.btnReject}
                      onClick={() => recusarSolicitacao(u)}
                      disabled={ocupado}
                    >
                      ✕ Recusar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Seção 2: Colaboradores Ativos / Aprovados */}
      <section className={Style.sectionCard}>
        <div className={Style.sectionHeader}>
          <div>
            <h2 className={Style.sectionTitleGreen}>
              Colaboradores Ativos ({ativosFiltrados.length})
            </h2>
            <p className={Style.sectionSub}>
              Funcionários com acesso liberado à plataforma
            </p>
          </div>
        </div>

        <div className={Style.filterBar}>
          <div style={{ position: "relative", flex: "1 1 280px", display: "flex", alignItems: "center" }}>
            <input
              type="text"
              className={Style.searchInput}
              placeholder="Buscar colaborador por nome, e-mail, cargo, matrícula..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              style={{ width: "100%", paddingRight: busca ? "36px" : undefined }}
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca("")}
                aria-label="Limpar busca"
                style={{
                  position: "absolute",
                  right: "10px",
                  background: "none",
                  border: "none",
                  color: "var(--rx-text-muted)",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            )}
          </div>

          <select
            className={Style.filterSelect}
            value={filtroDept}
            onChange={(e) => setFiltroDept(e.target.value)}
            aria-label="Filtrar por departamento"
          >
            <option value="TODOS">Todos os departamentos</option>
            {DEPARTAMENTOS.map((dept) => (
              <option key={dept} value={dept}>
                {ROTULOS_DEPARTAMENTO[dept] || dept}
              </option>
            ))}
          </select>

          <select
            className={Style.filterSelect}
            value={filtroNivel}
            onChange={(e) => setFiltroNivel(e.target.value)}
            aria-label="Filtrar por nível de acesso"
          >
            <option value="TODOS">Todos os níveis</option>
            {niveisPermitidos.map((n) => (
              <option key={n.valor} value={n.valor}>
                {n.rotulo}
              </option>
            ))}
          </select>

          {(busca.trim() !== "" || filtroDept !== "TODOS" || filtroNivel !== "TODOS") && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setFiltroDept("TODOS");
                setFiltroNivel("TODOS");
              }}
              style={{
                height: "40px",
                padding: "0 14px",
                borderRadius: "10px",
                border: "1px solid var(--rx-border-strong)",
                backgroundColor: "var(--rx-bg-subtle)",
                color: "var(--rx-text-secondary)",
                fontFamily: "inherit",
                fontSize: "0.84rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>

        {carregando ? (
          <div className={Style.emptyBox}>Carregando colaboradores...</div>
        ) : ativosFiltrados.length === 0 ? (
          <div className={Style.emptyBox}>
            Nenhum colaborador ativo encontrado com os filtros atuais.
          </div>
        ) : (
          <div className={Style.activeGrid}>
            {ativosFiltrados.map((u) => {
              const ehProprioUsuario = u.id === usuarioLogado?.id;
              return (
                <article key={u.id} className={Style.activeCard}>
                  <div className={Style.userBlock} style={{ minWidth: 0 }}>
                    <div className={Style.avatarActive}>{obterIniciais(u.nome)}</div>
                    <div className={Style.userDetails}>
                      <h3 className={Style.userName}>{u.nome}</h3>
                      <p className={Style.userEmail}>{u.email}</p>
                      {(u.cargo || u.matricula || u.telefone || u.cpf) && (
                        <p className={Style.hintText}>
                          {[
                            u.cargo,
                            u.matricula ? `Mat: ${u.matricula}` : null,
                            u.telefone,
                            u.cpf,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      )}
                      <div className={Style.teamTags}>
                        <span className={Style.tagDept}>
                          {ROTULOS_DEPARTAMENTO[u.departamento] || u.departamento}
                        </span>
                        <span className={Style.tagRole}>{u.nivelAcesso}</span>
                        <span className={Style.tagActive}>Ativo</span>
                      </div>
                    </div>
                  </div>

                  {!ehProprioUsuario && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-end" }}>
                      {editandoAtivoId === u.id ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", justifyContent: "flex-end" }}>
                          <select
                            className={Style.miniSelect}
                            aria-label={`Departamento de ${u.nome}`}
                            value={obterAjuste(u).departamento}
                            onChange={(e) => alterarAjuste(u.id, "departamento", e.target.value)}
                            disabled={processandoId === u.id}
                          >
                            {DEPARTAMENTOS.map((dept) => (
                              <option key={dept} value={dept}>
                                {ROTULOS_DEPARTAMENTO[dept] || dept}
                              </option>
                            ))}
                          </select>
                          <select
                            className={Style.miniSelect}
                            aria-label={`Nível de acesso de ${u.nome}`}
                            value={obterAjuste(u).nivelAcesso}
                            onChange={(e) => alterarAjuste(u.id, "nivelAcesso", e.target.value)}
                            disabled={processandoId === u.id}
                          >
                            {niveisPermitidos.map((n) => (
                              <option key={n.valor} value={n.valor}>
                                {n.rotulo}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className={Style.btnApprove}
                            onClick={() => salvarEdicaoAtivo(u)}
                            disabled={processandoId === u.id}
                          >
                            {processandoId === u.id ? "Salvando..." : "Salvar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditandoAtivoId(null)}
                            disabled={processandoId === u.id}
                            style={{
                              padding: "7px 12px",
                              borderRadius: "8px",
                              border: "1px solid var(--rx-border-strong)",
                              backgroundColor: "var(--rx-bg-subtle)",
                              color: "var(--rx-text-secondary)",
                              fontSize: "0.8rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            onClick={() => setEditandoAtivoId(u.id)}
                            disabled={processandoId === u.id}
                            style={{
                              padding: "7px 12px",
                              borderRadius: "8px",
                              border: "1px solid var(--rx-border-strong)",
                              backgroundColor: "var(--rx-bg-subtle)",
                              color: "var(--rx-text-primary)",
                              fontSize: "0.8rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Editar perfil
                          </button>
                          <button
                            type="button"
                            className={Style.btnDeactivate}
                            onClick={() => inativarFuncionario(u)}
                            disabled={processandoId === u.id}
                          >
                            Suspender
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialogModal
        aberto={Boolean(acaoConfirmacao)}
        titulo={
          acaoConfirmacao?.tipo === "recusar"
            ? "Recusar e remover solicitação"
            : "Suspender acesso do colaborador"
        }
        descricao={
          acaoConfirmacao?.user
            ? acaoConfirmacao.tipo === "recusar"
              ? `Deseja realmente recusar e excluir a solicitação de cadastro de "${acaoConfirmacao.user.nome}" (${acaoConfirmacao.user.email})?`
              : `Deseja suspender o acesso de "${acaoConfirmacao.user.nome}"? Ele voltará para a lista de solicitações pendentes/inativas e poderá ser reativado a qualquer momento.`
            : ""
        }
        textoConfirmar={
          acaoConfirmacao?.tipo === "recusar" ? "Sim, recusar solicitação" : "Sim, suspender acesso"
        }
        textoCancelar="Cancelar"
        perigo
        processando={Boolean(acaoConfirmacao?.user && processandoId === acaoConfirmacao.user.id)}
        onConfirmar={executarAcaoConfirmada}
        onCancelar={() => setAcaoConfirmacao(null)}
      />
    </div>
  );
}

export default CadastroFuncionario;
