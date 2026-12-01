import { useState, useEffect, useMemo, useCallback } from "react";
import Style from "../components/css/creator.module.css";
import notebook from "../assets/image 16.png";
import { Link, useLocation } from "react-router-dom";
import Header from "../components/header";
import ManagerDashboard from "../components/dashboard/ManagerDashboard";
import AcompanhamentoAlunosSection from "../components/dashboard/AcompanhamentoAlunosSection";
import EditCourseModal from "../components/dashboard/EditCourseModal";
import FeedbacksGestorSection from "../components/dashboard/FeedbacksGestorSection";
import ConfirmDialogModal from "../components/ConfirmDialogModal";
import { carregarPainelFeedbacksGestor } from "../utils/feedbacksApi";
import {
  DEPARTAMENTOS,
  ROTULOS_DEPARTAMENTO,
  calcularResumoCurso,
  montarPayloadAtualizacaoCurso,
} from "../components/dashboard/dashboardMetrics";
import { avaliarValidadeCurso } from "../utils/progressoCurso";
import { pluralizar } from "../utils/certificadosApi";

import coverHardware from "../assets/thumb1.png";
import coverAutomation from "../assets/thumb2.png";
import coverMarketing from "../assets/thumb3.png";
import coverPython from "../assets/thumb4.png";
import coverFinance from "../assets/thumb5.png";
import coverTyping from "../assets/thumb6.png";
import trash from "../assets/trash.svg";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO, resolverUrlMidia } from "../utils/apiConfig";
const CAPAS_PADRAO = [coverPython, coverHardware, coverAutomation, coverMarketing, coverFinance, coverTyping];

function lerUsuarioLogado() {
  try {
    const salvo = localStorage.getItem("usuarioLogado");
    return salvo ? JSON.parse(salvo) : null;
  } catch {
    return null;
  }
}

function obterIniciais(nome) {
  if (!nome) return "RX";
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function obterRotuloVisibilidade(visibilidade) {
  if (!Array.isArray(visibilidade) || visibilidade.length === 0) {
    return "Todos os setores";
  }
  return visibilidade.join(", ");
}

function Creator() {
  const location = useLocation();
  const [usuario] = useState(lerUsuarioLogado);
  const [cursos, setCursos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [matriculas, setMatriculas] = useState([]);
  const [empresaAtual, setEmpresaAtual] = useState(null);
  const [painelFeedbacks, setPainelFeedbacks] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erroConexao, setErroConexao] = useState("");

  // Filtros da grade de cursos
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroDept, setFiltroDept] = useState("TODOS");
  const [ordenacao, setOrdenacao] = useState("recentes");

  // Modal de edição rápida e ações
  const [cursoEmEdicao, setCursoEmEdicao] = useState(null);
  const [cursoParaExcluir, setCursoParaExcluir] = useState(null);
  const [excluindoCurso, setExcluindoCurso] = useState(false);
  const [alternandoId, setAlternandoId] = useState(null);

  const empresaIdUsuario = usuario?.empresa?.id || null;
  const nivelUsuario = String(usuario?.nivelAcesso || "").toUpperCase();
  const ehSuperAdmin = nivelUsuario === "SUPER_ADMIN";
  const podeEditarConteudo = nivelUsuario === "ADMIN" || ehSuperAdmin;
  const podeAprovarFuncionarios = ehSuperAdmin;

  const buscarDadosPainel = useCallback(async () => {
    const endpointCursos = empresaIdUsuario
      ? `${URL_BACKEND}/cursos/empresa/${empresaIdUsuario}`
      : `${URL_BACKEND}/cursos`;
    const endpointUsuarios = empresaIdUsuario
      ? `${URL_BACKEND}/usuarios/empresa/${empresaIdUsuario}`
      : `${URL_BACKEND}/usuarios`;
    const endpointMatriculas = empresaIdUsuario
      ? `${URL_BACKEND}/matriculas/empresa/${empresaIdUsuario}`
      : `${URL_BACKEND}/matriculas`;

    const resultado = {
      cursos: null,
      usuarios: null,
      matriculas: null,
      empresaAtual: undefined,
      painelFeedbacks: null,
      erroConexao: "",
    };

    try {
      const empresaFiltroFeedback = empresaIdUsuario || null;

      const [resCursos, resUsuarios, resMatriculas, resEmpresas, resFeedbacks] =
        await Promise.allSettled([
          fetch(endpointCursos),
          fetch(endpointUsuarios),
          fetch(endpointMatriculas),
          fetch(`${URL_BACKEND}/empresas`),
          usuario?.id
            ? carregarPainelFeedbacksGestor(usuario.id, empresaFiltroFeedback)
            : Promise.resolve(null),
        ]);

      if (resCursos.status === "fulfilled" && resCursos.value.ok) {
        const dadosCursos = await resCursos.value.json();
        const listaCursos = Array.isArray(dadosCursos) ? dadosCursos : [];
        resultado.cursos = podeEditarConteudo
          ? listaCursos
          : listaCursos.filter((c) => c?.ativo !== false);
      } else {
        resultado.erroConexao =
          "Não foi possível carregar os cursos do servidor no momento.";
      }

      if (resUsuarios.status === "fulfilled" && resUsuarios.value.ok) {
        const dadosUsuarios = await resUsuarios.value.json();
        const listaUsuarios = Array.isArray(dadosUsuarios) ? dadosUsuarios : [];
        resultado.usuarios = empresaIdUsuario
          ? listaUsuarios.filter((u) => u?.empresa?.id === empresaIdUsuario)
          : listaUsuarios;
      }

      if (resMatriculas.status === "fulfilled" && resMatriculas.value.ok) {
        const dadosMatriculas = await resMatriculas.value.json();
        const listaMatriculas = Array.isArray(dadosMatriculas) ? dadosMatriculas : [];
        resultado.matriculas = empresaIdUsuario
          ? listaMatriculas.filter(
              (m) =>
                m?.curso?.empresa?.id === empresaIdUsuario ||
                m?.aluno?.empresa?.id === empresaIdUsuario
            )
          : listaMatriculas;
      }

      if (resEmpresas.status === "fulfilled" && resEmpresas.value.ok) {
        const dadosEmpresas = await resEmpresas.value.json();
        const listaEmpresas = Array.isArray(dadosEmpresas) ? dadosEmpresas : [];
        if (empresaIdUsuario) {
          resultado.empresaAtual =
            listaEmpresas.find((e) => e.id === empresaIdUsuario) || usuario?.empresa || null;
        } else if (listaEmpresas.length > 0) {
          const limiteTotal = listaEmpresas.reduce(
            (acc, e) => acc + (Number(e?.limiteUsuarios) || 0),
            0
          );
          resultado.empresaAtual = {
            ...listaEmpresas[0],
            limiteUsuarios: limiteTotal || listaEmpresas[0].limiteUsuarios,
          };
        }
      } else if (usuario?.empresa) {
        resultado.empresaAtual = usuario.empresa;
      }

      if (resFeedbacks.status === "fulfilled" && resFeedbacks.value) {
        resultado.painelFeedbacks = resFeedbacks.value;
      }
    } catch (err) {
      console.error("Erro ao carregar painel do gestor:", err);
      resultado.erroConexao = MENSAGEM_ERRO_CONEXAO;
    }

    return resultado;
  }, [empresaIdUsuario, podeEditarConteudo, usuario]);

  const aplicarResultadoPainel = useCallback((resultado) => {
    if (resultado.cursos !== null) setCursos(resultado.cursos);
    if (resultado.usuarios !== null) setUsuarios(resultado.usuarios);
    if (resultado.matriculas !== null) setMatriculas(resultado.matriculas);
    if (resultado.empresaAtual !== undefined) setEmpresaAtual(resultado.empresaAtual);
    if (resultado.painelFeedbacks !== null) setPainelFeedbacks(resultado.painelFeedbacks);
    setErroConexao(resultado.erroConexao);
    setCarregando(false);
  }, []);

  const recarregarFeedbacks = useCallback(async () => {
    if (!usuario?.id) return;
    try {
      const dados = await carregarPainelFeedbacksGestor(
        usuario.id,
        empresaIdUsuario || null
      );
      setPainelFeedbacks(dados);
    } catch (err) {
      console.warn("Não foi possível atualizar feedbacks do gestor:", err);
    }
  }, [usuario, empresaIdUsuario]);

  const carregarPainel = useCallback(async () => {
    setCarregando(true);
    setErroConexao("");
    const resultado = await buscarDadosPainel();
    aplicarResultadoPainel(resultado);
  }, [buscarDadosPainel, aplicarResultadoPainel]);

  useEffect(() => {
    let cancelado = false;
    buscarDadosPainel().then((resultado) => {
      if (!cancelado) {
        aplicarResultadoPainel(resultado);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [buscarDadosPainel, aplicarResultadoPainel]);

  useEffect(() => {
    if (carregando || location.hash !== "#painel-feedbacks-gestor") return;
    const el = document.getElementById("painel-feedbacks-gestor");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [carregando, location.hash]);

  const excluirCurso = (id, titulo) => {
    setCursoParaExcluir({ id, titulo });
  };

  const confirmarExclusaoCurso = async () => {
    if (!cursoParaExcluir?.id || excluindoCurso) return;
    const { id } = cursoParaExcluir;
    setExcluindoCurso(true);
    setErroConexao("");
    try {
      const resp = await fetch(`${URL_BACKEND}/cursos/${id}`, { method: "DELETE" });
      if (resp.ok) {
        setCursos((atual) => atual.filter((c) => c.id !== id));
        if (localStorage.getItem("ultimoCursoCriadoId") === String(id)) {
          localStorage.removeItem("ultimoCursoCriadoId");
          localStorage.removeItem("rascunhoCurso");
        }
        setCursoParaExcluir(null);
        recarregarFeedbacks();
      } else {
        setErroConexao("Não foi possível excluir o curso selecionado.");
      }
    } catch (e) {
      console.error("Erro ao excluir curso:", e);
      setErroConexao("Erro de conexão com o servidor ao tentar excluir o curso.");
    } finally {
      setExcluindoCurso(false);
    }
  };

  const alternarStatusCurso = async (curso) => {
    setAlternandoId(curso.id);
    setErroConexao("");
    try {
      const novoAtivo = curso.ativo === false;
      const payload = montarPayloadAtualizacaoCurso(curso, { ativo: novoAtivo });
      const resp = await fetch(`${URL_BACKEND}/cursos/${curso.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const atualizado = await resp.json();
        setCursos((atual) =>
          atual.map((item) => (item.id === curso.id ? atualizado : item))
        );
      } else {
        setErroConexao("Não foi possível atualizar o status de publicação do curso.");
      }
    } catch (e) {
      console.error("Erro ao alternar status do curso:", e);
      setErroConexao("Erro de conexão com o servidor ao atualizar o curso.");
    } finally {
      setAlternandoId(null);
    }
  };

  const aoSalvarModal = (cursoAtualizado, apenasRecarregar = false) => {
    if (cursoAtualizado) {
      setCursos((atual) =>
        atual.map((c) => (c.id === cursoAtualizado.id ? cursoAtualizado : c))
      );
    }
    if (apenasRecarregar) {
      carregarPainel();
    }
  };

  const matriculasPorCurso = useMemo(() => {
    const mapa = new Map();
    for (const m of matriculas) {
      const cid = m?.curso?.id;
      if (!cid) continue;
      if (!mapa.has(cid)) mapa.set(cid, []);
      mapa.get(cid).push(m);
    }
    return mapa;
  }, [matriculas]);

  const cursosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    const lista = cursos.filter((curso) => {
      if (filtroStatus === "ativos" && curso.ativo === false) return false;
      if (filtroStatus === "pausados" && curso.ativo !== false) return false;

      if (filtroDept !== "TODOS") {
        const vis = Array.isArray(curso.visibilidade) ? curso.visibilidade : [];
        if (vis.length > 0 && !vis.includes(filtroDept)) return false;
      }

      if (termo) {
        const texto = [
          curso.titulo,
          curso.subDescricao,
          curso.autor?.nome,
          curso.descricao,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(termo)) return false;
      }

      return true;
    });

    lista.sort((a, b) => {
      if (ordenacao === "aulas") {
        return (b.recursos?.length || 0) - (a.recursos?.length || 0);
      }
      if (ordenacao === "titulo") {
        return (a.titulo || "").localeCompare(b.titulo || "", "pt-BR");
      }
      return (b.id || 0) - (a.id || 0);
    });

    return lista;
  }, [cursos, busca, filtroStatus, filtroDept, ordenacao]);

  const primeiroNome = usuario?.nome ? usuario.nome.trim().split(/\s+/)[0] : null;
  const nomeEmpresaHero =
    empresaAtual?.nomeFantasia ||
    empresaAtual?.razaoSocial ||
    usuario?.empresa?.nomeFantasia ||
    "REMIXE Corporativo";

  const pendentesAprovacao = useMemo(
    () => usuarios.filter((u) => u?.ativo === false).length,
    [usuarios]
  );

  const reportesPendentesCount =
    Number(painelFeedbacks?.resumo?.reportesAbertos || 0) +
    Number(painelFeedbacks?.resumo?.reportesEmAnalise || 0);

  const resumoFeedbackPorCurso = useMemo(() => {
    const mapa = new Map();
    const lista = painelFeedbacks?.resumoPorCurso || [];
    for (const item of lista) {
      mapa.set(item.cursoId, item);
    }
    return mapa;
  }, [painelFeedbacks]);

  const rolarParaFeedbacks = () => {
    const el = document.getElementById("painel-feedbacks-gestor");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const rolarParaAcompanhamento = () => {
    const el = document.getElementById("acompanhamento-alunos-gestor");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const filtrosAtivos =
    busca.trim() !== "" || filtroStatus !== "todos" || filtroDept !== "TODOS";

  const limparFiltros = () => {
    setBusca("");
    setFiltroStatus("todos");
    setFiltroDept("TODOS");
    setOrdenacao("recentes");
  };

  return (
    <div className={Style.creatorPage}>
      <Header />

      <section className={Style.heroBox}>
        <div className={Style.heroText}>
          <div className={Style.heroWelcome}>
            <span className={Style.heroMessage}>
              {ehSuperAdmin
                ? "SUPER ADMIN (FUNDADOR)"
                : podeEditarConteudo
                ? "ADMINISTRADOR"
                : "GESTOR (MODO ESPECTADOR)"}{" "}
              • {nomeEmpresaHero}
            </span>
            <h1 className={Style.welcomeMessage}>
              {primeiroNome ? `Olá, ${primeiroNome}!` : "Painel do Gestor"}
            </h1>
          </div>

          <p className={Style.heroLabel}>
            {podeEditarConteudo
              ? "Acompanhe indicadores da sua organização, monitore quem está assistindo cada curso e configure visibilidade e publicação de cada trilha em tempo real."
              : "Modo espectador: acompanhe em tempo real quem está assistindo o quê, a evolução de cada colaborador nos cursos e os indicadores da organização."}
          </p>

          <div className={Style.heroActions}>
            {podeEditarConteudo ? (
              <Link to="/Informacoes" className={Style.ctaButton}>
                + Criar novo curso com IA
              </Link>
            ) : (
              <button
                type="button"
                onClick={rolarParaAcompanhamento}
                className={Style.ctaButton}
              >
                👁 Ver quem está assistindo
              </button>
            )}
            {podeAprovarFuncionarios && (
              <Link to="/Funcionarios" className={Style.secondaryBtn}>
                {pendentesAprovacao > 0
                  ? `Gerenciar acessos e equipe (${pluralizar(pendentesAprovacao, "pendente", "pendentes")})`
                  : "Gerenciar acessos e equipe"}
              </Link>
            )}
            {podeEditarConteudo && reportesPendentesCount > 0 && (
              <button
                type="button"
                onClick={rolarParaFeedbacks}
                className={Style.secondaryBtn}
                style={{
                  borderColor: "var(--rx-red-border)",
                  backgroundColor: "var(--rx-red-soft)",
                  color: "var(--rx-red-text)",
                }}
              >
                ⚑ Reportes pendentes ({reportesPendentesCount})
              </button>
            )}
            <Link to="/selecaoCurso" className={Style.secondaryBtn}>
              Ver catálogo aluno
            </Link>
            <button
              type="button"
              onClick={carregarPainel}
              className={Style.refreshBtn}
              disabled={carregando}
            >
              {carregando ? "Atualizando..." : "↻ Atualizar painel"}
            </button>
          </div>
        </div>

        <img src={notebook} alt="" className={Style.notebook} />
      </section>

      {erroConexao && (
        <div className={Style.errorBanner} role="alert">
          <span>{erroConexao}</span>
          <button
            type="button"
            onClick={carregarPainel}
            className={Style.clearFilterBtn}
          >
            Tentar novamente
          </button>
        </div>
      )}

      <ManagerDashboard
        cursos={cursos}
        usuarios={usuarios}
        matriculas={matriculas}
        empresa={empresaAtual}
        carregando={carregando}
        onEditarCurso={setCursoEmEdicao}
        podeEditarConteudo={podeEditarConteudo}
        podeGerenciarFuncionarios={podeAprovarFuncionarios}
      />

      <AcompanhamentoAlunosSection
        matriculas={matriculas}
        cursos={cursos}
        usuarios={usuarios}
        carregando={carregando}
      />

      <FeedbacksGestorSection
        painelFeedbacks={painelFeedbacks}
        cursos={cursos}
        usuarioId={usuario?.id || null}
        carregando={carregando}
        somenteLeitura={!podeEditarConteudo}
        onEditarCurso={podeEditarConteudo ? setCursoEmEdicao : undefined}
        onAtualizarPainel={recarregarFeedbacks}
      />

      <section className={Style.courseSection}>
        <div className={Style.sectionHeader}>
          <h2 className={`${Style.sectionTitle} ${Style.sectionTitleGreen}`}>
            {podeEditarConteudo
              ? `Gerenciar Cursos (${cursosFiltrados.length})`
              : `Cursos da Organização (${cursosFiltrados.length})`}
          </h2>
          <span className={Style.resultCount}>
            Exibindo {cursosFiltrados.length} de {pluralizar(cursos.length, "curso", "cursos")}
          </span>
        </div>

        <div className={Style.filterToolbar}>
          <div className={Style.searchInputWrap}>
            <svg
              className={Style.searchIcon}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className={Style.searchInput}
              placeholder="Buscar por título, resumo ou autor..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          {podeEditarConteudo && (
            <div className={Style.statusPills} role="group" aria-label="Filtrar por status">
              <button
                type="button"
                className={`${Style.statusPillBtn} ${filtroStatus === "todos" ? Style.statusPillBtnActive : ""}`}
                onClick={() => setFiltroStatus("todos")}
              >
                Todos
              </button>
              <button
                type="button"
                className={`${Style.statusPillBtn} ${filtroStatus === "ativos" ? Style.statusPillBtnActive : ""}`}
                onClick={() => setFiltroStatus("ativos")}
              >
                Ativos
              </button>
              <button
                type="button"
                className={`${Style.statusPillBtn} ${filtroStatus === "pausados" ? Style.statusPillBtnActive : ""}`}
                onClick={() => setFiltroStatus("pausados")}
              >
                Pausados
              </button>
            </div>
          )}

          <select
            className={Style.filterSelect}
            value={filtroDept}
            onChange={(e) => setFiltroDept(e.target.value)}
            aria-label="Filtrar por departamento"
          >
            <option value="TODOS">Todos os setores</option>
            {DEPARTAMENTOS.map((dept) => (
              <option key={dept} value={dept}>
                {ROTULOS_DEPARTAMENTO[dept] || dept}
              </option>
            ))}
          </select>

          <select
            className={Style.filterSelect}
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value)}
            aria-label="Ordenar cursos"
          >
            <option value="recentes">Mais recentes</option>
            <option value="aulas">Mais aulas</option>
            <option value="titulo">Ordem alfabética</option>
          </select>

          {filtrosAtivos && (
            <button
              type="button"
              className={Style.clearFilterBtn}
              onClick={limparFiltros}
            >
              Limpar filtros
            </button>
          )}
        </div>

        {carregando ? (
          <div className={Style.emptyStateBox}>
            <p>Carregando cursos e indicadores do banco de dados...</p>
          </div>
        ) : cursosFiltrados.length === 0 ? (
          <div className={Style.emptyStateBox}>
            <p>
              {cursos.length === 0
                ? "Nenhum curso cadastrado ainda para esta organização."
                : "Nenhum curso encontrado com os filtros aplicados."}
            </p>
            {filtrosAtivos ? (
              <button
                type="button"
                className={Style.clearFilterBtn}
                onClick={limparFiltros}
              >
                Mostrar todos os cursos
              </button>
            ) : podeEditarConteudo ? (
              <Link to="/Informacoes" className={Style.ctaButton}>
                + Criar primeiro curso com IA
              </Link>
            ) : null}
          </div>
        ) : (
          <div className={Style.carousel}>
            <div className={Style.courseGrid}>
              {cursosFiltrados.map((curso, index) => {
                const resumo = calcularResumoCurso(
                  curso,
                  matriculasPorCurso.get(curso.id) || []
                );
                const validade = avaliarValidadeCurso(curso);
                const estaAtivo = curso.ativo !== false;
                const feedbackCurso = resumoFeedbackPorCurso.get(curso.id);

                return (
                  <article
                    key={curso.id}
                    className={`${Style.courseCard} ${!estaAtivo ? Style.courseCardPaused : ""}`}
                  >
                    <div className={Style.coverWrapper}>
                      <img
                        src={
                          resolverUrlMidia(curso.imagemCapa) ||
                          CAPAS_PADRAO[index % CAPAS_PADRAO.length]
                        }
                        alt={curso.titulo}
                        className={Style.courseCover}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = CAPAS_PADRAO[index % CAPAS_PADRAO.length];
                        }}
                      />
                      <div className={Style.coverBadges}>
                        <span
                          className={
                            estaAtivo
                              ? Style.statusBadgeActive
                              : Style.statusBadgePaused
                          }
                        >
                          {estaAtivo ? "Ativo" : "Pausado"}
                        </span>
                        <span
                          className={Style.deptBadge}
                          title={obterRotuloVisibilidade(curso.visibilidade)}
                        >
                          {obterRotuloVisibilidade(curso.visibilidade)}
                        </span>
                      </div>
                    </div>

                    <div className={Style.courseBody}>
                      <div>
                        <h3 className={Style.courseTitle}>{curso.titulo}</h3>
                        {curso.subDescricao && (
                          <p className={Style.subDescClamp}>{curso.subDescricao}</p>
                        )}
                      </div>

                      <div className={Style.courseAuthorRow}>
                        <p className={Style.courseAuthor}>
                          <span className={Style.authorAvatar}>
                            {obterIniciais(curso.autor?.nome)}
                          </span>
                          <span className={Style.authorNameText}>
                            {curso.autor?.nome || "Autor REMIXE"}
                          </span>
                        </p>
                        <span className={Style.workloadChip}>
                          {pluralizar(resumo.totalAulas, "aula", "aulas")} • {curso.cargaHoraria || 1}h
                        </span>
                      </div>

                      <p
                        style={{
                          margin: "0",
                          fontSize: "0.78rem",
                          fontWeight: "700",
                          color: validade.bloqueado ? "var(--rx-red-text)" : "var(--rx-text-muted)",
                          backgroundColor: validade.bloqueado ? "var(--rx-red-soft)" : "var(--rx-bg-subtle)",
                          border: `1px solid ${validade.bloqueado ? "var(--rx-red-border)" : "var(--rx-border-subtle)"}`,
                          borderRadius: "8px",
                          padding: "5px 10px",
                        }}
                      >
                        ⏱ {validade.resumo}
                      </p>

                      {feedbackCurso &&
                        (feedbackCurso.totalAvaliacoes > 0 ||
                          feedbackCurso.reportesAbertos > 0) && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              flexWrap: "wrap",
                              fontSize: "0.75rem",
                              fontWeight: "700",
                            }}
                          >
                            {feedbackCurso.totalAvaliacoes > 0 && (
                              <span
                                style={{
                                  padding: "3px 9px",
                                  borderRadius: "999px",
                                  backgroundColor: "var(--rx-amber-soft)",
                                  border: "1px solid var(--rx-amber-border)",
                                  color: "var(--rx-amber-text)",
                                }}
                              >
                                ⭐ {Number(feedbackCurso.mediaNota).toFixed(1)} (
                                {feedbackCurso.totalAvaliacoes})
                              </span>
                            )}
                            {feedbackCurso.reportesAbertos > 0 && (
                              <button
                                type="button"
                                onClick={rolarParaFeedbacks}
                                style={{
                                  padding: "3px 9px",
                                  borderRadius: "999px",
                                  backgroundColor: "var(--rx-red-soft)",
                                  border: "1px solid var(--rx-red-border)",
                                  color: "var(--rx-red-text)",
                                  fontFamily: "inherit",
                                  fontSize: "0.75rem",
                                  fontWeight: "700",
                                  cursor: "pointer",
                                }}
                              >
                                ⚑ {pluralizar(feedbackCurso.reportesAbertos, "reporte", "reportes")}
                              </button>
                            )}
                          </div>
                        )}

                      <div className={Style.formatChips}>
                        <span
                          className={`${Style.formatChip} ${resumo.formatosPresentes.video ? Style.formatChipReady : ""}`}
                        >
                          Vídeo
                        </span>
                        <span
                          className={`${Style.formatChip} ${resumo.formatosPresentes.slides ? Style.formatChipReady : ""}`}
                        >
                          Slides
                        </span>
                        <span
                          className={`${Style.formatChip} ${resumo.formatosPresentes.audio ? Style.formatChipReady : ""}`}
                        >
                          Áudio
                        </span>
                        <span
                          className={`${Style.formatChip} ${resumo.formatosPresentes.pdf ? Style.formatChipReady : ""}`}
                        >
                          PDF
                        </span>
                        <span
                          className={`${Style.formatChip} ${resumo.formatosPresentes.quiz ? Style.formatChipReady : ""}`}
                        >
                          Quiz
                        </span>
                      </div>

                      <div className={Style.progressBlock}>
                        <div className={Style.progressInfo}>
                          <span>
                            {resumo.temMatriculas
                              ? `Conclusão (${pluralizar(resumo.totalMatriculas, "aluno", "alunos")})`
                              : "Prontidão Materiais IA"}
                          </span>
                          <span className={Style.progressValue}>
                            {resumo.temMatriculas
                              ? `${resumo.mediaProgresso}%`
                              : `${resumo.coberturaIaPercent}%`}
                          </span>
                        </div>
                        <div className={Style.progressTrack}>
                          <div
                            className={
                              resumo.temMatriculas
                                ? Style.progressFillBlue
                                : Style.progressFill
                            }
                            style={{
                              width: `${
                                resumo.temMatriculas
                                  ? resumo.mediaProgresso
                                  : resumo.coberturaIaPercent
                              }%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className={Style.courseActions}>
                        {podeEditarConteudo ? (
                          <>
                            <button
                              type="button"
                              className={Style.configButton}
                              onClick={() => setCursoEmEdicao(curso)}
                            >
                              Configurar
                            </button>
                            <Link
                              to={`/estudio-ia?cursoId=${curso.id}&passo=2`}
                              className={Style.configButton}
                              style={{ textDecoration: "none", textAlign: "center" }}
                              title="Editar módulos, aulas e publicar no Wizard de 3 etapas"
                            >
                              {estaAtivo ? "Módulos" : "Revisar"}
                            </Link>
                            <button
                              type="button"
                              className={Style.toggleButton}
                              onClick={() => alternarStatusCurso(curso)}
                              disabled={alternandoId === curso.id}
                              title={estaAtivo ? "Pausar curso" : "Publicar curso"}
                            >
                              {alternandoId === curso.id
                                ? "..."
                                : estaAtivo
                                ? "Pausar"
                                : "Publicar"}
                            </button>
                            <Link
                              to={`/aula?id=${curso.id}&preview=gestor`}
                              className={Style.previewButton}
                              title="Visualizar como aluno"
                            >
                              Abrir
                            </Link>
                            <button
                              type="button"
                              className={Style.deleteButton}
                              aria-label="Excluir curso"
                              onClick={() => excluirCurso(curso.id, curso.titulo)}
                            >
                              <img src={trash} alt="Excluir" />
                            </button>
                          </>
                        ) : (
                          <Link
                            to={`/aula?id=${curso.id}&preview=gestor`}
                            className={Style.previewButton}
                            style={{ width: "100%", textAlign: "center" }}
                            title="Assistir e visualizar conteúdos do curso"
                          >
                            Assistir Curso
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {cursoEmEdicao && (
        <EditCourseModal
          key={cursoEmEdicao.id}
          curso={cursoEmEdicao}
          urlBackend={URL_BACKEND}
          onFechar={() => setCursoEmEdicao(null)}
          onSalvo={aoSalvarModal}
        />
      )}

      <ConfirmDialogModal
        aberto={Boolean(cursoParaExcluir)}
        titulo="Excluir curso permanentemente"
        descricao={
          cursoParaExcluir
            ? `Tem certeza de que deseja excluir o curso "${cursoParaExcluir.titulo}"? Esta ação removerá os módulos, materiais e matrículas associadas.`
            : ""
        }
        textoConfirmar="Sim, excluir curso"
        textoCancelar="Cancelar"
        perigo
        processando={excluindoCurso}
        onConfirmar={confirmarExclusaoCurso}
        onCancelar={() => setCursoParaExcluir(null)}
      />
    </div>
  );
}

export default Creator;
