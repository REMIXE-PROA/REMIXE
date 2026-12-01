import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import styles from "../components/css/selecaoCurso.module.css";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import CertificadoModal from "../components/aluno/CertificadoModal.jsx";
import devImage from "../assets/devImg.png";
import DesenvolvimentoWeb from "../assets/desenvolvimentoWeb.png";
import PythonBasico from "../assets/pythonBasico.png";
import JavaScript from "../assets/javaScript.png";
import ReactImg from "../assets/react.png";
import GitHub from "../assets/gitHub.png";
import {
  lerUsuarioLogado,
  montarMapaProgressoUsuario,
  obterAulasVisiveis,
  obterProximaAulaCurso,
  avaliarValidadeCurso,
} from "../utils/progressoCurso";
import {
  DEPARTAMENTOS,
  ROTULOS_DEPARTAMENTO,
} from "../utils/usuarioUtils";
import { pluralizar, flexionar } from "../utils/certificadosApi";
import { URL_BACKEND, resolverUrlMidia } from "../utils/apiConfig";
const IMAGENS_CAPA = [PythonBasico, DesenvolvimentoWeb, JavaScript, devImage, ReactImg, GitHub];

const MODALIDADES = [
  {
    id: "original",
    rotulo: "Vídeo",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="4" />
        <polygon points="10 8.5 16 12 10 15.5 10 8.5" />
      </svg>
    ),
  },
  {
    id: "organizacao",
    rotulo: "Apresentação",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h20" />
        <path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
        <path d="m7 21 5-5 5 5" />
        <path d="M7.5 11.5 10.5 8.5l2.5 2.5 3.5-3.5" />
      </svg>
    ),
  },
  {
    id: "revisao",
    rotulo: "Resumo",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" />
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
    ),
  },
  {
    id: "documentacao",
    rotulo: "Documentação",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    id: "tutor",
    rotulo: "Tutor IA",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <path d="M9.5 9h.01" />
        <path d="M14.5 9h.01" />
      </svg>
    ),
  },
  {
    id: "fixacao",
    rotulo: "Fixação",
    icone: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
];

function obterCardsPorLargura() {
  if (typeof window === "undefined") return 4;
  if (window.innerWidth <= 680) return 1;
  if (window.innerWidth <= 1024) return 2;
  if (window.innerWidth < 1280) return 3;
  return 4;
}

function capaFallback(index) {
  return IMAGENS_CAPA[index % IMAGENS_CAPA.length];
}

function capaDoCurso(curso, index) {
  return resolverUrlMidia(curso?.imagemCapa) || capaFallback(index);
}

function CarrosselCursosSection({
  titulo,
  itens,
  progressoMapa,
  cursoDestaqueId,
  deptUsuario,
  cardsPorPagina,
  verTodos,
  onAlternarVerTodos,
  pagina,
  onMudarPagina,
  onSelecionarCurso,
}) {
  if (!itens || itens.length === 0) return null;

  const totalPaginas = Math.max(1, Math.ceil(itens.length / cardsPorPagina));
  const paginaAtual = verTodos ? 0 : Math.min(pagina, totalPaginas - 1);
  const visiveis = verTodos
    ? itens
    : itens.slice(paginaAtual * cardsPorPagina, (paginaAtual + 1) * cardsPorPagina);

  const podeVoltar = !verTodos && paginaAtual > 0;
  const podeAvancar = !verTodos && paginaAtual < totalPaginas - 1;

  return (
    <section className={styles.coursesSection}>
      <div className={styles.coursesHeader}>
        <h2 className={styles.sectionTitle}>
          <span>{titulo}</span>
          <span className={styles.sectionCountPill}>{itens.length}</span>
        </h2>

        <div className={styles.headerControls}>
          {itens.length > cardsPorPagina && (
            <button
              type="button"
              className={styles.viewAll}
              onClick={onAlternarVerTodos}
            >
              {verTodos ? "Mostrar carrossel" : "Ver todos"}
            </button>
          )}
          {!verTodos && totalPaginas > 1 && (
            <>
              <button
                type="button"
                className={styles.smallArrowBtn}
                aria-label={`Página anterior de ${titulo}`}
                onClick={() => onMudarPagina(Math.max(0, paginaAtual - 1))}
                disabled={!podeVoltar}
              >
                ‹
              </button>
              <button
                type="button"
                className={styles.smallArrowBtn}
                aria-label={`Próxima página de ${titulo}`}
                onClick={() => onMudarPagina(Math.min(totalPaginas - 1, paginaAtual + 1))}
                disabled={!podeAvancar}
              >
                ›
              </button>
            </>
          )}
        </div>
      </div>

      <div className={styles.carouselWrapper}>
        {!verTodos && totalPaginas > 1 && (
          <button
            type="button"
            className={styles.sideArrowLeft}
            aria-label={`Anterior em ${titulo}`}
            onClick={() => onMudarPagina(Math.max(0, paginaAtual - 1))}
            disabled={!podeVoltar}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}

        <div className={styles.coursesGrid}>
          {visiveis.map(({ curso, indiceOriginal }) => {
            const prog = progressoMapa.get(curso.id);
            const matriculado = Boolean(prog?.matriculaId);
            const percentual = matriculado ? prog.progresso : 0;
            const concluido = Boolean(matriculado && percentual >= 100);
            const aulasVisiveis = obterAulasVisiveis(curso);
            const totalAulas = prog?.totalAulas ?? aulasVisiveis.length;
            const concluidasCount = matriculado ? (prog?.aulasConcluidasCount ?? 0) : 0;
            const proximaInfo = obterProximaAulaCurso(curso, prog?.concluidasIds);
            const destinoAula = !matriculado
              ? `/curso?id=${curso.id}`
              : proximaInfo?.aula?.id && !concluido
              ? `/aula?id=${curso.id}&aula=${proximaInfo.aula.id}`
              : `/aula?id=${curso.id}`;

            const validade = avaliarValidadeCurso(curso, prog?.dataMatricula, concluido);
            const vis = Array.isArray(curso.visibilidade) ? curso.visibilidade : [];
            const ehMeuSetor = Boolean(deptUsuario && vis.includes(deptUsuario));
            const emFoco = cursoDestaqueId === curso.id;
            const fallback = capaFallback(indiceOriginal);

            return (
              <article
                key={curso.id}
                className={`${styles.courseCard} ${emFoco ? styles.courseCardActive : ""}`}
                onClick={() => onSelecionarCurso(curso)}
              >
                <div className={styles.cardImageContainer}>
                  <img
                    src={capaDoCurso(curso, indiceOriginal)}
                    alt={curso.titulo}
                    className={styles.cardImg}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = fallback;
                    }}
                  />
                  <div className={styles.cardTopBadgeWrap}>
                    {ehMeuSetor ? (
                      <span className={`${styles.cardOverlayPill} ${styles.cardOverlayPillRecommended}`}>
                        Para {ROTULOS_DEPARTAMENTO[deptUsuario] || deptUsuario}
                      </span>
                    ) : vis.length > 0 ? (
                      <span className={styles.cardOverlayPill}>{vis.join(", ")}</span>
                    ) : (
                      <span className={styles.cardOverlayPill}>Para toda empresa</span>
                    )}

                    {validade.bloqueado ? (
                      <span className={`${styles.cardOverlayPill} ${styles.cardOverlayPillExpired}`}>
                        {validade.badgeTexto}
                      </span>
                    ) : emFoco ? (
                      <span className={`${styles.cardOverlayPill} ${styles.cardOverlayPillActive}`}>
                        Em destaque
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className={styles.cardContent}>
                  <h3 className={styles.cardCourseTitle} title={curso.titulo}>
                    {curso.titulo}
                  </h3>

                  <div className={styles.instructorInfo}>
                    <span className={styles.instructorLeft}>
                      <span>{curso.autor?.nome || "Especialista REMIXE"}</span>
                    </span>
                    <span className={styles.cardMetaRight}>
                      {pluralizar(totalAulas, "aula", "aulas")} • {curso.cargaHoraria || 1}h
                    </span>
                  </div>

                  {prog ? (
                    <>
                      <div className={styles.cardProgressHeader}>
                        <span>
                          {concluido
                            ? "Concluído"
                            : `Progresso (${concluidasCount}/${totalAulas})`}
                        </span>
                        <span
                          className={
                            validade.bloqueado
                              ? styles.progressPercentExpired
                              : concluido
                              ? styles.progressPercentGreen
                              : styles.progressPercent
                          }
                        >
                          {validade.bloqueado ? validade.badgeTexto : `${percentual}%`}
                        </span>
                      </div>
                      <div className={styles.cardProgressTrack}>
                        <div
                          className={styles.cardProgressFill}
                          style={{ width: `${Math.min(100, percentual)}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <div className={styles.statusNotStarted}>
                      <span className={styles.statusNotStartedLeft}>
                        <span className={styles.circleEmpty} />
                        <span>0% Iniciado</span>
                      </span>
                      <span
                        className={
                          validade.bloqueado ? styles.validityMutedWarn : undefined
                        }
                      >
                        {validade.badgeTexto}
                      </span>
                    </div>
                  )}

                  <Link
                    to={validade.bloqueado && matriculado ? `/presentation?id=${curso.id}` : destinoAula}
                    className={styles.btnAccessCourse}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span>
                      {concluido
                        ? "Revisar Curso"
                        : validade.bloqueado
                        ? "Ver Turma"
                        : matriculado
                        ? "Continuar Curso"
                        : "Ver Curso & Matricular"}
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        {!verTodos && totalPaginas > 1 && (
          <button
            type="button"
            className={styles.sideArrowRight}
            aria-label={`Próximo em ${titulo}`}
            onClick={() => onMudarPagina(Math.min(totalPaginas - 1, paginaAtual + 1))}
            disabled={!podeAvancar}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}

function SelecaoCurso() {
  const [usuario] = useState(lerUsuarioLogado);
  const [modalidade, setModalidade] = useState("original");
  const [cursos, setCursos] = useState([]);
  const [progressoMapa, setProgressoMapa] = useState(() => new Map());
  const [cursoSelecionadoId, setCursoSelecionadoId] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroDept, setFiltroDept] = useState("TODOS");

  const [cardsPorPagina, setCardsPorPagina] = useState(obterCardsPorLargura);
  const [paginaAndamento, setPaginaAndamento] = useState(0);
  const [paginaNovos, setPaginaNovos] = useState(0);
  const [verTodosAndamento, setVerTodosAndamento] = useState(false);
  const [verTodosNovos, setVerTodosNovos] = useState(false);
  const [certificadoSelecionado, setCertificadoSelecionado] = useState(null);

  const nivelUsuario = String(usuario?.nivelAcesso || "").toUpperCase();
  const ehGestao =
    nivelUsuario === "GESTOR" ||
    nivelUsuario === "ADMIN" ||
    nivelUsuario === "SUPER_ADMIN";

  useEffect(() => {
    const aoRedimensionar = () => {
      setCardsPorPagina(obterCardsPorLargura());
    };
    window.addEventListener("resize", aoRedimensionar);
    return () => window.removeEventListener("resize", aoRedimensionar);
  }, []);

  useEffect(() => {
    let cancelado = false;

    const carregar = async () => {
      try {
        const empresaId = usuario?.empresa?.id;
        const endpoint = empresaId
          ? `${URL_BACKEND}/cursos/empresa/${empresaId}?apenasAtivos=true`
          : `${URL_BACKEND}/cursos?apenasAtivos=true`;

        const resCursos = await fetch(endpoint);
        if (!resCursos.ok) throw new Error("Falha ao buscar cursos no servidor.");
        const dados = await resCursos.json();
        const listaBruta = Array.isArray(dados) ? dados : [];
        const ativos = listaBruta.filter((c) => c?.ativo !== false);
        let listaFinal = ativos;

        // Para colaborador comum, oculta cursos exclusivos de outros setores
        if (usuario && !ehGestao && usuario.departamento) {
          listaFinal = listaFinal.filter((c) => {
            const vis = Array.isArray(c?.visibilidade) ? c.visibilidade : [];
            return vis.length === 0 || vis.includes(usuario.departamento);
          });
        }

        let matriculas = [];
        if (usuario?.id) {
          try {
            const resMat = await fetch(`${URL_BACKEND}/matriculas/aluno/${usuario.id}`);
            if (resMat.ok) {
              matriculas = await resMat.json();
            }
          } catch (errMat) {
            console.warn("Não foi possível carregar matrículas do aluno:", errMat);
          }
        }

        if (!cancelado) {
          setCursos(listaFinal);
          setProgressoMapa(
            montarMapaProgressoUsuario(usuario?.id, listaFinal, matriculas)
          );
          setCarregando(false);
        }
      } catch (err) {
        console.error("Erro ao carregar cursos:", err);
        if (!cancelado) {
          setErro("Não foi possível carregar o catálogo de cursos no momento. Tente novamente.");
          setCarregando(false);
        }
      }
    };

    carregar();
    return () => {
      cancelado = true;
    };
  }, [usuario, ehGestao, nivelUsuario]);

  const deptUsuario = usuario?.departamento || "";

  // Prioriza destacar o curso em andamento mais adiantado para continuar de onde parou
  const cursoDestaque = useMemo(() => {
    if (cursos.length === 0) return null;
    if (cursoSelecionadoId != null) {
      const escolhido = cursos.find((c) => c.id === cursoSelecionadoId);
      if (escolhido) return escolhido;
    }

    const emProgresso = cursos
      .filter((c) => {
        const p = progressoMapa.get(c.id);
        return p && p.progresso > 0 && p.progresso < 100;
      })
      .sort(
        (a, b) =>
          (progressoMapa.get(b.id)?.progresso || 0) -
          (progressoMapa.get(a.id)?.progresso || 0)
      );
    if (emProgresso.length > 0) return emProgresso[0];

    const iniciadoSemAvanco = cursos.find((c) => {
      const p = progressoMapa.get(c.id);
      return p && p.progresso < 100;
    });
    if (iniciadoSemAvanco) return iniciadoSemAvanco;

    if (deptUsuario) {
      const doSetor = cursos.find(
        (c) => Array.isArray(c.visibilidade) && c.visibilidade.includes(deptUsuario)
      );
      if (doSetor) return doSetor;
    }

    return cursos[0];
  }, [cursos, cursoSelecionadoId, progressoMapa, deptUsuario]);

  const indiceDestaque = useMemo(() => {
    if (!cursoDestaque) return 0;
    const idx = cursos.findIndex((c) => c.id === cursoDestaque.id);
    return idx >= 0 ? idx : 0;
  }, [cursos, cursoDestaque]);

  const cursosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return cursos
      .map((c, idx) => ({ curso: c, indiceOriginal: idx }))
      .filter(({ curso: c }) => {
        const prog = progressoMapa.get(c.id);
        const pct = prog ? prog.progresso : 0;

        if (filtroStatus === "nao_iniciados" && prog) return false;
        if (filtroStatus === "andamento" && (!prog || pct >= 100)) return false;
        if (filtroStatus === "concluidos" && pct < 100) return false;

        if (filtroDept === "MEU_SETOR" && deptUsuario) {
          const vis = Array.isArray(c?.visibilidade) ? c.visibilidade : [];
          if (vis.length > 0 && !vis.includes(deptUsuario)) return false;
        } else if (filtroDept !== "TODOS" && filtroDept !== "MEU_SETOR") {
          const vis = Array.isArray(c?.visibilidade) ? c.visibilidade : [];
          if (vis.length > 0 && !vis.includes(filtroDept)) return false;
        }

        if (termo) {
          const texto = [c.titulo, c.subDescricao, c.descricao, c.autor?.nome]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!texto.includes(termo)) return false;
        }

        return true;
      });
  }, [cursos, progressoMapa, busca, filtroStatus, filtroDept, deptUsuario]);

  const meusCursosLista = useMemo(() => {
    return cursosFiltrados
      .filter(({ curso }) => progressoMapa.has(curso.id))
      .sort((a, b) => {
        const pA = progressoMapa.get(a.curso.id)?.progresso || 0;
        const pB = progressoMapa.get(b.curso.id)?.progresso || 0;
        const concA = pA >= 100 ? 1 : 0;
        const concB = pB >= 100 ? 1 : 0;
        if (concA !== concB) return concA - concB;
        return pB - pA;
      });
  }, [cursosFiltrados, progressoMapa]);

  const novosCursosLista = useMemo(() => {
    return cursosFiltrados
      .filter(({ curso }) => !progressoMapa.has(curso.id))
      .sort((a, b) => {
        if (!deptUsuario) return 0;
        const visA = Array.isArray(a.curso.visibilidade) ? a.curso.visibilidade : [];
        const visB = Array.isArray(b.curso.visibilidade) ? b.curso.visibilidade : [];
        const recA = visA.includes(deptUsuario) ? 1 : 0;
        const recB = visB.includes(deptUsuario) ? 1 : 0;
        return recB - recA;
      });
  }, [cursosFiltrados, progressoMapa, deptUsuario]);

  const temFiltroAtivo =
    busca.trim() !== "" || filtroStatus !== "todos" || filtroDept !== "TODOS";

  const limparFiltros = () => {
    setBusca("");
    setFiltroStatus("todos");
    setFiltroDept("TODOS");
    setPaginaAndamento(0);
    setPaginaNovos(0);
  };

  const selecionarCursoParaDestaque = (curso) => {
    setCursoSelecionadoId(curso.id);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const progDestaque = cursoDestaque ? progressoMapa.get(cursoDestaque.id) : null;
  const matriculadoDestaque = Boolean(progDestaque?.matriculaId);
  const pctDestaque = matriculadoDestaque ? progDestaque.progresso : 0;
  const destaqueConcluido = Boolean(matriculadoDestaque && pctDestaque >= 100);
  const proximaDestaque = cursoDestaque
    ? obterProximaAulaCurso(cursoDestaque, progDestaque?.concluidasIds)
    : null;
  const totalAulasDestaque =
    progDestaque?.totalAulas ?? obterAulasVisiveis(cursoDestaque).length;

  const validadeDestaque = cursoDestaque
    ? avaliarValidadeCurso(cursoDestaque, progDestaque?.dataMatricula, destaqueConcluido)
    : null;

  const urlContinuarDestaque = cursoDestaque
    ? !matriculadoDestaque || validadeDestaque?.bloqueado
      ? `/presentation?id=${cursoDestaque.id}`
      : `/course?id=${cursoDestaque.id}${
          proximaDestaque?.aula?.id && !destaqueConcluido
            ? `&aula=${proximaDestaque.aula.id}`
            : ""
        }&modo=${modalidade}`
    : "/selecaoCurso";

  const rotuloEyebrowHero = !matriculadoDestaque
    ? "Disponível para matrícula"
    : destaqueConcluido
    ? "Curso concluído!"
    : pctDestaque > 0
    ? "Continue de onde parou!"
    : "Matriculado • Pronto para começar!";

  const visDestaque = Array.isArray(cursoDestaque?.visibilidade)
    ? cursoDestaque.visibilidade
    : [];

  return (
    <div className={styles.pageWrapper}>
      <Header />

      {/* HERO CARD EM DESTAQUE */}
      {carregando ? (
        <section className={styles.container}>
          <div className={styles.skeletonHero} />
        </section>
      ) : (
        cursoDestaque && (
          <section className={styles.container}>
            <div className={styles.mainCard}>
              <div className={styles.imageColumn}>
                <img
                  src={capaDoCurso(cursoDestaque, indiceDestaque)}
                  alt=""
                  aria-hidden="true"
                  className={styles.courseImageBackdrop}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = capaFallback(indiceDestaque);
                  }}
                />
                <img
                  src={capaDoCurso(cursoDestaque, indiceDestaque)}
                  alt={cursoDestaque.titulo}
                  className={styles.courseImage}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = capaFallback(indiceDestaque);
                  }}
                />
                <div className={styles.heroImageBadges}>
                  {visDestaque.length > 0 ? (
                    <span
                      className={`${styles.heroGlassBadge} ${
                        deptUsuario && visDestaque.includes(deptUsuario)
                          ? styles.heroGlassBadgeGreen
                          : ""
                      }`}
                    >
                      {visDestaque
                        .map((d) => ROTULOS_DEPARTAMENTO[d] || d)
                        .join(" • ")}
                    </span>
                  ) : (
                    <span className={styles.heroGlassBadge}>Trilha Corporativa</span>
                  )}
                </div>
              </div>

              <div className={styles.contentColumn}>
                <div>
                  <div className={styles.heroTopRow}>
                    <div className={styles.continueBadge}>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span>{rotuloEyebrowHero}</span>
                    </div>

                    <span className={styles.heroMetaStats}>
                      {cursoDestaque.autor?.nome || "Especialista REMIXE"} •{" "}
                      {pluralizar(totalAulasDestaque, "aula", "aulas")} •{" "}
                      {cursoDestaque.cargaHoraria || 1}h
                    </span>
                  </div>

                  <h1 className={styles.courseTitle}>{cursoDestaque.titulo}</h1>

                  {cursoDestaque.subDescricao && (
                    <p className={styles.heroSubDesc}>{cursoDestaque.subDescricao}</p>
                  )}

                  <div className={styles.heroTagRow}>
                    <div className={styles.moduleTag}>
                      {proximaDestaque?.aula
                        ? destaqueConcluido
                          ? totalAulasDestaque === 1
                            ? "Aula concluída • Revisão liberada"
                            : `Todas as ${totalAulasDestaque} aulas concluídas • Revisão liberada`
                          : `Aula ${proximaDestaque.indice + 1} de ${proximaDestaque.totalAulas} • ${proximaDestaque.aula.titulo}`
                        : `Carga horária: ${cursoDestaque.cargaHoraria || 1}h`}
                    </div>

                    {validadeDestaque && (
                      <span
                        className={`${styles.validityTagHero} ${
                          validadeDestaque.bloqueado ? styles.validityTagHeroExpired : ""
                        }`}
                      >
                        ⏱ {validadeDestaque.resumo}
                      </span>
                    )}
                  </div>
                </div>

                {matriculadoDestaque ? (
                  <>
                    <div className={styles.progressContainer}>
                      <div className={styles.progressHeader}>
                        <span className={styles.progressLabel}>
                          {destaqueConcluido ? "Curso concluído" : "Progresso geral"}{" "}
                          {progDestaque && totalAulasDestaque > 0 && (
                            <span className={styles.progressSubCount}>
                              • {progDestaque.aulasConcluidasCount} de{" "}
                              {pluralizar(totalAulasDestaque, "aula", "aulas")}
                            </span>
                          )}
                        </span>
                        <span className={styles.progressValue}>{pctDestaque}%</span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${Math.min(100, pctDestaque)}%` }}
                        />
                      </div>
                    </div>

                    <div className={styles.modalitySection}>
                      <p className={styles.modalityLabel}>
                        ESCOLHA COMO QUER APRENDER ESTA AULA:
                      </p>

                      <div className={styles.modalityGrid}>
                        {MODALIDADES.map((mod) => (
                          <button
                            key={mod.id}
                            type="button"
                            className={`${styles.modalityCard} ${
                              modalidade === mod.id ? styles.activeCard : ""
                            }`}
                            onClick={() => setModalidade(mod.id)}
                          >
                            <span className={styles.modalityIconWrap} aria-hidden="true">
                              {mod.icone}
                            </span>
                            <span>{mod.rotulo}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div
                    style={{
                      padding: "14px 18px",
                      borderRadius: "14px",
                      backgroundColor: "var(--rx-bg-subtle)",
                      border: "1px solid var(--rx-border-subtle)",
                      color: "var(--rx-text-secondary)",
                      fontSize: "0.9rem",
                      lineHeight: 1.5,
                    }}
                  >
                    <strong>Você ainda não está matriculado neste curso.</strong> Veja os detalhes completos antes de se matricular para liberar o acesso a{" "}
                    {pluralizar(totalAulasDestaque, "aula", "aulas")}, vídeos, slides em PDF, resumos, Tutor IA e quizzes.
                  </div>
                )}

                <div className={styles.actionRow}>
                  {matriculadoDestaque && (
                    <div className={styles.actionSideInfo}>
                      {progDestaque?.temBloqueioQuiz && !destaqueConcluido && (
                        <span className={styles.quizBlockNotice}>
                          ⏳ Revisão pendente para desbloquear quiz
                        </span>
                      )}
                      {!validadeDestaque?.bloqueado && (
                        <Link
                          to={`/presentation?id=${cursoDestaque.id}`}
                          className={styles.btnSecondaryHero}
                        >
                          Ver Sobre o Curso
                        </Link>
                      )}
                      {destaqueConcluido && (
                        <button
                          type="button"
                          className={styles.btnCertificate}
                          onClick={() => setCertificadoSelecionado(cursoDestaque)}
                        >
                          🏆 Emitir Certificado
                        </button>
                      )}
                    </div>
                  )}

                  <Link to={urlContinuarDestaque} className={styles.btnContinue}>
                    <span>
                      {!matriculadoDestaque
                        ? "Ver mais"
                        : validadeDestaque?.bloqueado
                        ? "Ver status da turma"
                        : destaqueConcluido
                        ? "Revisar aula"
                        : "Continuar aula"}
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )
      )}

      {/* CORPO DO CATÁLOGO: BUSCA + CARROSSÉIS */}
      <main className={styles.catalogMain}>
        {!carregando && !erro && cursos.length > 0 && (
          <div className={styles.catalogToolbar}>
            <div className={styles.searchWrap}>
              <svg
                className={styles.searchIcon}
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className={styles.catalogSearch}
                placeholder="Buscar curso por título, tema ou instrutor..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                style={{ paddingRight: busca ? "36px" : undefined }}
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
                    padding: "4px",
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <div className={styles.filterGroup}>
              <span className={styles.catalogResultCount}>
                {cursosFiltrados.length}{" "}
                {flexionar(cursosFiltrados.length, "curso", "cursos")}
              </span>

              <select
                className={styles.catalogSelect}
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                aria-label="Filtrar por status do aluno"
              >
                <option value="todos">Todos os status</option>
                <option value="andamento">Em andamento</option>
                <option value="nao_iniciados">Não iniciados</option>
                <option value="concluidos">Concluídos</option>
              </select>

              <select
                className={styles.catalogSelect}
                value={filtroDept}
                onChange={(e) => setFiltroDept(e.target.value)}
                aria-label="Filtrar por setor"
              >
                <option value="TODOS">Todos os setores</option>
                {deptUsuario && (
                  <option value="MEU_SETOR">
                    Para meu setor ({ROTULOS_DEPARTAMENTO[deptUsuario] || deptUsuario})
                  </option>
                )}
                {DEPARTAMENTOS.map((d) => (
                  <option key={d} value={d}>
                    {ROTULOS_DEPARTAMENTO[d] || d}
                  </option>
                ))}
              </select>

              {temFiltroAtivo && (
                <button
                  type="button"
                  className={styles.btnClearFilters}
                  onClick={limparFiltros}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>
        )}

        {carregando && (
          <div className={styles.coursesGrid}>
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className={styles.skeletonCard} />
            ))}
          </div>
        )}

        {erro && (
          <div className={`${styles.stateCard} ${styles.stateCardError}`}>{erro}</div>
        )}

        {!carregando && !erro && cursosFiltrados.length === 0 && (
          <div className={styles.stateCard}>
            <p style={{ margin: "0 0 12px 0" }}>
              Nenhum curso encontrado com os filtros aplicados.
            </p>
            {temFiltroAtivo && (
              <button
                type="button"
                className={styles.btnClearFilters}
                onClick={limparFiltros}
              >
                Mostrar todos os cursos
              </button>
            )}
          </div>
        )}

        {!carregando && !erro && cursosFiltrados.length > 0 && (
          <>
            <CarrosselCursosSection
              titulo="Meus cursos em andamento"
              itens={meusCursosLista}
              progressoMapa={progressoMapa}
              cursoDestaqueId={cursoDestaque?.id}
              deptUsuario={deptUsuario}
              cardsPorPagina={cardsPorPagina}
              verTodos={verTodosAndamento}
              onAlternarVerTodos={() => setVerTodosAndamento((v) => !v)}
              pagina={paginaAndamento}
              onMudarPagina={setPaginaAndamento}
              onSelecionarCurso={selecionarCursoParaDestaque}
            />

            <CarrosselCursosSection
              titulo="Explorar novos cursos"
              itens={novosCursosLista}
              progressoMapa={progressoMapa}
              cursoDestaqueId={cursoDestaque?.id}
              deptUsuario={deptUsuario}
              cardsPorPagina={cardsPorPagina}
              verTodos={verTodosNovos}
              onAlternarVerTodos={() => setVerTodosNovos((v) => !v)}
              pagina={paginaNovos}
              onMudarPagina={setPaginaNovos}
              onSelecionarCurso={selecionarCursoParaDestaque}
            />
          </>
        )}
      </main>

      {certificadoSelecionado && (
        <CertificadoModal
          curso={certificadoSelecionado}
          usuario={usuario}
          matriculaId={
            progressoMapa.get(certificadoSelecionado.id)?.matriculaId || null
          }
          dataConclusao={
            progressoMapa.get(certificadoSelecionado.id)?.dataMatricula || null
          }
          notaFinal={
            progressoMapa.get(certificadoSelecionado.id)?.totalTentativasQuiz > 0
              ? progressoMapa.get(certificadoSelecionado.id)?.notaAtual
              : null
          }
          onFechar={() => setCertificadoSelecionado(null)}
        />
      )}

      <Footer />
    </div>
  );
}

export default SelecaoCurso;
