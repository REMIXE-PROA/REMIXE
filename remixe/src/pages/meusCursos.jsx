import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import CertificadoModal from "../components/aluno/CertificadoModal.jsx";
import Style from "../components/css/meusCursos.module.css";
import {
  lerUsuarioLogado,
  montarMapaProgressoUsuario,
  avaliarValidadeCurso,
} from "../utils/progressoCurso";
import {
  listarCertificadosAluno,
  baixarPdfCertificado,
  pluralizar,
  flexionar,
} from "../utils/certificadosApi";
import {
  obterUidAluno,
  lerAulasFavoritas,
  alternarAulaFavorita,
  lerTodasNotasAulas,
  salvarNotaAula,
  lerGamificacao,
  calcularStreakDias,
  calcularConquistas,
} from "../utils/alunoStorage";

import PythonBasico from "../assets/pythonBasico.png";
import DesenvolvimentoWeb from "../assets/desenvolvimentoWeb.png";
import JavaScript from "../assets/javaScript.png";
import devImage from "../assets/devImg.png";
import ReactImg from "../assets/react.png";
import GitHub from "../assets/gitHub.png";
import { URL_BACKEND, resolverUrlMidia } from "../utils/apiConfig";
const IMAGENS_CAPA = [PythonBasico, DesenvolvimentoWeb, JavaScript, devImage, ReactImg, GitHub];

function formatarData(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("pt-BR");
}

const ABAS_PRINCIPAIS = ["cursos", "certificados", "favoritas", "conquistas"];

function MeusCursos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [usuario] = useState(lerUsuarioLogado);
  const uidAluno = obterUidAluno(usuario);

  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const abaUrl = searchParams.get("aba");
  const abaPrincipal = ABAS_PRINCIPAIS.includes(abaUrl) ? abaUrl : "cursos";
  const trocarAbaPrincipal = (novaAba) => {
    setSearchParams(novaAba === "cursos" ? {} : { aba: novaAba }, { replace: true });
  };
  const [abaStatus, setAbaStatus] = useState("todos");
  const [busca, setBusca] = useState("");
  const [certificadoSelecionado, setCertificadoSelecionado] = useState(null);
  const [certificadosMapa, setCertificadosMapa] = useState(() => new Map());
  const [baixandoCodigo, setBaixandoCodigo] = useState("");

  const [favoritas, setFavoritas] = useState(() => lerAulasFavoritas(uidAluno));
  const [notasMapa, setNotasMapa] = useState(() => lerTodasNotasAulas(uidAluno));
  const [gami] = useState(() => lerGamificacao(uidAluno));

  const cursosMatriculadosIds = useMemo(
    () => new Set(itens.map((i) => Number(i.curso?.id))),
    [itens]
  );

  const removerFavorita = (recursoId) => {
    setFavoritas(alternarAulaFavorita(uidAluno, { recursoId }));
  };

  const removerNota = (recursoId) => {
    setNotasMapa({ ...salvarNotaAula(uidAluno, { recursoId }, "") });
  };

  useEffect(() => {
    let cancelado = false;

    const carregarMeusCursos = async () => {
      if (!usuario?.id) {
        if (!cancelado) {
          setItens([]);
          setCertificadosMapa(new Map());
          setCarregando(false);
        }
        return;
      }

      try {
        const uid = usuario.id;
        const empresaId = usuario?.empresa?.id;
        const endpointCursos = empresaId
          ? `${URL_BACKEND}/cursos/empresa/${empresaId}?apenasAtivos=true`
          : `${URL_BACKEND}/cursos?apenasAtivos=true`;

        const [resMat, resCursos, resCerts] = await Promise.allSettled([
          fetch(`${URL_BACKEND}/matriculas/aluno/${uid}`),
          fetch(endpointCursos),
          listarCertificadosAluno(uid),
        ]);

        const matriculas =
          resMat.status === "fulfilled" && resMat.value.ok
            ? await resMat.value.json()
            : [];
        const todosCursos =
          resCursos.status === "fulfilled" && resCursos.value.ok
            ? await resCursos.value.json()
            : [];
        const certificadosLista =
          resCerts.status === "fulfilled" && Array.isArray(resCerts.value)
            ? resCerts.value
            : [];

        const mapaCerts = new Map();
        for (const c of certificadosLista) {
          if (c?.cursoId) {
            mapaCerts.set(c.cursoId, c);
          }
        }

        const mapaPorCurso = montarMapaProgressoUsuario(
          uid,
          Array.isArray(todosCursos) ? todosCursos : [],
          Array.isArray(matriculas) ? matriculas : []
        );

        if (!cancelado) {
          setItens(Array.from(mapaPorCurso.values()));
          setCertificadosMapa(mapaCerts);
          setErro("");
          setCarregando(false);
        }
      } catch (e) {
        console.error("Erro ao carregar Meu Aprendizado:", e);
        if (!cancelado) {
          setErro("Não foi possível carregar suas matrículas do servidor.");
          setCarregando(false);
        }
      }
    };

    carregarMeusCursos();
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  const notasLista = useMemo(
    () =>
      Object.values(notasMapa || {}).sort((a, b) =>
        String(b.atualizadoEm || "").localeCompare(String(a.atualizadoEm || ""))
      ),
    [notasMapa]
  );

  const metricas = useMemo(() => {
    const totalCursos = itens.length;
    const concluidos = itens.filter(
      (i) => i.progresso >= 100 || i.status === "CONCLUIDA"
    ).length;
    const emAndamento = totalCursos - concluidos;
    const aulasConcluidas = itens.reduce(
      (acc, i) => acc + (i.aulasConcluidasCount || 0),
      0
    );
    const totalAulas = itens.reduce((acc, i) => acc + (i.totalAulas || 0), 0);
    const progressoMedio =
      totalCursos > 0
        ? Math.round(itens.reduce((acc, i) => acc + (i.progresso || 0), 0) / totalCursos)
        : 0;

    const tentativas = gami?.totalTentativasQuiz || 0;
    const acertos = gami?.acertosQuiz || 0;
    const taxaAcertoQuiz =
      tentativas > 0 ? Math.round((acertos / tentativas) * 100) : 0;
    const streakDias = calcularStreakDias(gami?.diasEstudo);

    return {
      totalCursos,
      concluidos,
      emAndamento,
      aulasConcluidas,
      totalAulas,
      progressoMedio,
      xp: gami?.xp || 0,
      streakDias,
      tentativas,
      acertos,
      taxaAcertoQuiz,
    };
  }, [itens, gami]);

  const certificadosDisponiveis = useMemo(
    () =>
      itens.filter(
        (i) =>
          (i.progresso >= 100 || i.status === "CONCLUIDA") &&
          i.curso?.emitirCertificado !== false
      ),
    [itens]
  );

  const conquistas = useMemo(
    () =>
      calcularConquistas({
        gami,
        totalAulasConcluidas: metricas.aulasConcluidas,
        totalCursosConcluidos: metricas.concluidos,
        totalNotas: notasLista.length,
        totalFavoritas: favoritas.length,
      }),
    [gami, metricas.aulasConcluidas, metricas.concluidos, notasLista.length, favoritas.length]
  );

  const itensFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens.filter((item) => {
      const concluido = item.progresso >= 100 || item.status === "CONCLUIDA";
      if (abaStatus === "andamento" && concluido) return false;
      if (abaStatus === "concluidos" && !concluido) return false;

      if (termo) {
        const texto = [
          item.curso?.titulo,
          item.curso?.subDescricao,
          item.curso?.autor?.nome,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [itens, abaStatus, busca]);

  const handleBaixarPdfDireto = async (certificado, tituloCurso) => {
    if (!certificado?.codigoValidacao) return;
    setBaixandoCodigo(certificado.codigoValidacao);
    try {
      await baixarPdfCertificado(certificado.codigoValidacao, tituloCurso);
    } catch (e) {
      setErro(e?.message || "Erro ao baixar o PDF oficial.");
    } finally {
      setBaixandoCodigo("");
    }
  };

  const primeiroNome = usuario?.nome ? usuario.nome.trim().split(/\s+/)[0] : "Aluno";
  const empresaNome =
    usuario?.empresa?.nomeFantasia ||
    usuario?.empresa?.razaoSocial ||
    "REMIXE Corporativo";

  return (
    <div className={Style.pageWrapper}>
      <Header />

      <section className={Style.heroCard}>
        <div className={Style.heroInfo}>
          <span className={Style.heroBadge}>
            {usuario?.departamento || "COLABORADOR"} • {empresaNome}
          </span>
          <h1 className={Style.heroTitle}>
            Meu Aprendizado ({primeiroNome})
          </h1>
          <p className={Style.heroSubtitle}>
            Acompanhe o progresso dos seus cursos, emita certificados, consulte anotações e evolua suas conquistas.
          </p>
        </div>

        <div className={Style.heroActions}>
          <Link to="/selecaoCurso" className={Style.catalogBtn}>
            Explorar Cursos
          </Link>
        </div>
      </section>

      <section className={Style.statsGrid} aria-label="Resumo do aluno">
        <article className={Style.statCard}>
          <p className={Style.statLabel}>Cursos Inscritos</p>
          <p className={Style.statValue}>{metricas.totalCursos}</p>
          <p className={Style.statSub}>
            {metricas.emAndamento} em andamento • {pluralizar(metricas.concluidos, "concluído", "concluídos")}
          </p>
        </article>

        <article className={Style.statCard}>
          <p className={Style.statLabel}>Progresso Médio</p>
          <p className={Style.statValue}>{metricas.progressoMedio}%</p>
          <div className={Style.statBarTrack}>
            <div
              className={Style.statBarFill}
              style={{ width: `${metricas.progressoMedio}%` }}
            />
          </div>
        </article>

        <article className={Style.statCard}>
          <p className={Style.statLabel}>XP & Sequência</p>
          <p className={Style.statValue}>{metricas.xp} XP</p>
          <p className={Style.statSub}>
            🔥 {pluralizar(metricas.streakDias, "dia seguido", "dias seguidos")} •{" "}
            {pluralizar(certificadosDisponiveis.length, "certificado", "certificados")}
          </p>
        </article>

        <article className={Style.statCard}>
          <p className={Style.statLabel}>Aproveitamento Quiz</p>
          <p className={Style.statValue}>
            {metricas.tentativas > 0 ? `${metricas.taxaAcertoQuiz}%` : "—"}
          </p>
          <p className={Style.statSub}>
            {metricas.tentativas > 0
              ? `${pluralizar(metricas.acertos, "acerto", "acertos")} em ${pluralizar(metricas.tentativas, "tentativa", "tentativas")}`
              : "Responda ao 1º quiz"}
          </p>
        </article>
      </section>

      {/* Navegação por Abas de Meu Aprendizado */}
      <div className={Style.mainTabsBar} role="tablist" aria-label="Seções de Meu Aprendizado">
        <button
          type="button"
          className={`${Style.mainTabBtn} ${abaPrincipal === "cursos" ? Style.mainTabBtnActive : ""}`}
          onClick={() => trocarAbaPrincipal("cursos")}
        >
          Cursos ({metricas.totalCursos})
        </button>
        <button
          type="button"
          className={`${Style.mainTabBtn} ${abaPrincipal === "certificados" ? Style.mainTabBtnActive : ""}`}
          onClick={() => trocarAbaPrincipal("certificados")}
        >
          Certificados ({certificadosDisponiveis.length})
        </button>
        <button
          type="button"
          className={`${Style.mainTabBtn} ${abaPrincipal === "favoritas" ? Style.mainTabBtnActive : ""}`}
          onClick={() => trocarAbaPrincipal("favoritas")}
        >
          Favoritas & Notas ({favoritas.length + notasLista.length})
        </button>
        <button
          type="button"
          className={`${Style.mainTabBtn} ${abaPrincipal === "conquistas" ? Style.mainTabBtnActive : ""}`}
          onClick={() => trocarAbaPrincipal("conquistas")}
        >
          Conquistas & Quizzes
        </button>
      </div>

      <section className={Style.contentSection}>
        {abaPrincipal === "cursos" && (
          <>
            <div className={Style.filterBar}>
              <div className={Style.tabsGroup} role="tablist" aria-label="Filtrar cursos por status">
                <button
                  type="button"
                  className={`${Style.tabBtn} ${abaStatus === "todos" ? Style.tabBtnActive : ""}`}
                  onClick={() => setAbaStatus("todos")}
                >
                  Todos ({metricas.totalCursos})
                </button>
                <button
                  type="button"
                  className={`${Style.tabBtn} ${abaStatus === "andamento" ? Style.tabBtnActive : ""}`}
                  onClick={() => setAbaStatus("andamento")}
                >
                  Em andamento ({metricas.emAndamento})
                </button>
                <button
                  type="button"
                  className={`${Style.tabBtn} ${abaStatus === "concluidos" ? Style.tabBtnActive : ""}`}
                  onClick={() => setAbaStatus("concluidos")}
                >
                  Concluídos ({metricas.concluidos})
                </button>
              </div>

              <input
                type="text"
                className={Style.searchInput}
                placeholder="Buscar em meus cursos..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>

            {!usuario ? (
              <div className={Style.emptyCard}>
                <h2 className={Style.emptyTitle}>Faça login para ver seus cursos</h2>
                <p>Entre com sua conta corporativa para salvar e acompanhar seu progresso.</p>
                <Link to="/login" className={Style.catalogBtn}>
                  Ir para Login
                </Link>
              </div>
            ) : carregando ? (
              <div className={Style.emptyCard}>
                <p>Carregando seus cursos e progresso...</p>
              </div>
            ) : erro ? (
              <div className={Style.emptyCard}>
                <p>{erro}</p>
              </div>
            ) : itensFiltrados.length === 0 ? (
              <div className={Style.emptyCard}>
                <h2 className={Style.emptyTitle}>
                  {itens.length === 0
                    ? "Você ainda não iniciou nenhum curso"
                    : "Nenhum curso encontrado com esse filtro"}
                </h2>
                <p>
                  {itens.length === 0
                    ? "Escolha um curso na aba Cursos para começar a estudar e acompanhar sua evolução aqui."
                    : "Limpe a busca ou troque a aba de status para visualizar seus outros cursos."}
                </p>
                {itens.length === 0 && (
                  <Link to="/selecaoCurso" className={Style.catalogBtn}>
                    Explorar Cursos ➔
                  </Link>
                )}
              </div>
            ) : (
              <div className={Style.coursesGrid}>
                {itensFiltrados.map((item, idx) => {
                  const {
                    curso,
                    matriculaId,
                    progresso,
                    totalAulas,
                    aulasConcluidasCount,
                    dataMatricula,
                    temBloqueioQuiz,
                    notaAtual = 0,
                    notaMinima = 70,
                    exigeAvaliacoes = false,
                    pendenteMedia = false,
                    totalTentativasQuiz = 0,
                  } = item;
                  const certOficial = certificadosMapa.get(curso.id) || null;
                  const concluido = !pendenteMedia && (item.status === "CONCLUIDA" || progresso >= 100);
                  const naoIniciado = progresso === 0;
                  const validade = avaliarValidadeCurso(curso, dataMatricula, concluido);
                  const fallbackCapa = IMAGENS_CAPA[idx % IMAGENS_CAPA.length];
                  const capa = resolverUrlMidia(curso?.imagemCapa) || fallbackCapa;

                  return (
                    <article key={curso.id} className={Style.courseCard}>
                      <div className={Style.coverWrapper}>
                        <img
                          src={capa}
                          alt={curso.titulo}
                          className={Style.coverImg}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = fallbackCapa;
                          }}
                        />
                        <span
                          className={
                            concluido
                              ? Style.statusPillDone
                              : validade.bloqueado || naoIniciado
                              ? Style.statusPillNotStarted
                              : Style.statusPillDoing
                          }
                        >
                          {concluido
                            ? "Concluído ✓"
                            : pendenteMedia
                            ? "Média pendente"
                            : validade.bloqueado
                            ? validade.badgeTexto
                            : naoIniciado
                            ? "Iniciado (0%)"
                            : "Em andamento"}
                        </span>
                      </div>

                      <div className={Style.cardBody}>
                        <div>
                          <h3 className={Style.courseTitle}>{curso.titulo}</h3>
                          <p className={Style.courseMeta}>
                            {curso.autor?.nome || "Especialista REMIXE"} • {curso.cargaHoraria || 1}h
                            {dataMatricula ? ` • Matrícula ${formatarData(dataMatricula)}` : ""}
                          </p>
                          <p
                            style={{
                              margin: "6px 0 0 0",
                              fontSize: "0.78rem",
                              fontWeight: "700",
                              color: validade.bloqueado ? "#B91C1C" : "var(--rx-text-muted)",
                            }}
                          >
                            ⏱ {validade.resumo}
                          </p>
                          {(totalTentativasQuiz > 0 || exigeAvaliacoes) && (
                            <p
                              style={{
                                margin: "4px 0 0 0",
                                fontSize: "0.78rem",
                                fontWeight: "700",
                                color: pendenteMedia
                                  ? "#B45309"
                                  : exigeAvaliacoes && totalTentativasQuiz > 0 && notaAtual >= notaMinima
                                  ? "var(--rx-accent-text)"
                                  : "var(--rx-text-muted)",
                              }}
                            >
                              🎯 Média no Quiz: {totalTentativasQuiz > 0 ? `${notaAtual}%` : "sem tentativas"}
                              {exigeAvaliacoes ? ` (mín. ${notaMinima}%)` : ""}
                            </p>
                          )}
                        </div>

                        <div className={Style.progressBox}>
                          <div className={Style.progressHeader}>
                            <span>Progresso no curso</span>
                            <span className={Style.progressPercent}>{progresso}%</span>
                          </div>
                          <div className={Style.progressTrack}>
                            <div
                              className={Style.progressFill}
                              style={{ width: `${progresso}%` }}
                            />
                          </div>
                          <div className={Style.progressDetail}>
                            <span>
                              {aulasConcluidasCount} de {pluralizar(totalAulas, "aula concluída", "aulas concluídas")}
                            </span>
                            <span>
                              {concluido
                                ? "100% completo"
                                : pendenteMedia
                                ? `Falta média mínima (${notaMinima}%)`
                                : `${flexionar(Math.max(0, totalAulas - aulasConcluidasCount), "Falta", "Faltam")} ${Math.max(0, totalAulas - aulasConcluidasCount)}`}
                            </span>
                          </div>
                        </div>

                        {pendenteMedia && !validade.bloqueado && (
                          <div className={Style.quizAlert}>
                            Aulas concluídas, mas sua média atual ({notaAtual}%) está abaixo de {notaMinima}%. Pratique a Fixação para liberar o certificado.
                          </div>
                        )}

                        {temBloqueioQuiz && !concluido && !validade.bloqueado && (
                          <div className={Style.quizAlert}>
                            Revisão pendente no Quiz de uma aula para desbloquear nova tentativa.
                          </div>
                        )}

                        <div className={Style.cardFooter}>
                          <Link
                            to={
                              validade.bloqueado
                                ? `/presentation?id=${curso.id}`
                                : pendenteMedia
                                ? `/course?id=${curso.id}&modo=fixacao`
                                : `/course?id=${curso.id}`
                            }
                            className={concluido ? Style.reviewBtn : Style.continueBtn}
                          >
                            {concluido
                              ? "Revisar ↺"
                              : validade.bloqueado
                              ? "Ver Turma"
                              : pendenteMedia
                              ? "Praticar Fixação ➔"
                              : progresso > 0
                              ? "Continuar ➔"
                              : "Começar ➔"}
                          </Link>
                          {concluido && curso.emitirCertificado !== false ? (
                            <button
                              type="button"
                              className={Style.certBtnCard}
                              onClick={() =>
                                setCertificadoSelecionado({
                                  curso,
                                  matriculaId,
                                  certificado: certOficial,
                                  dataConclusao: certOficial?.dataEmissao || dataMatricula,
                                  notaFinal: totalTentativasQuiz > 0 ? notaAtual : null,
                                })
                              }
                            >
                              Certificado
                            </button>
                          ) : (
                            <Link
                              to={`/presentation?id=${curso.id}`}
                              className={Style.aboutBtn}
                            >
                              Detalhes
                            </Link>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {abaPrincipal === "certificados" && (
          certificadosDisponiveis.length === 0 ? (
            <div className={Style.emptyCard}>
              <h2 className={Style.emptyTitle}>Nenhum certificado emitido ainda</h2>
              <p>Conclua 100% das aulas e quizzes de um curso para liberar seu certificado corporativo.</p>
              <Link to="/selecaoCurso" className={Style.catalogBtn}>
                Ir para Cursos
              </Link>
            </div>
          ) : (
            <div className={Style.coursesGrid}>
              {certificadosDisponiveis.map((item, idx) => {
                const { curso, matriculaId, dataMatricula, notaAtual = 0, totalTentativasQuiz = 0 } = item;
                const certOficial = certificadosMapa.get(curso.id) || null;
                const fallbackCapa = IMAGENS_CAPA[idx % IMAGENS_CAPA.length];
                const capa = resolverUrlMidia(curso?.imagemCapa) || fallbackCapa;
                const baixandoEste = Boolean(
                  certOficial?.codigoValidacao &&
                    baixandoCodigo === certOficial.codigoValidacao
                );
                return (
                  <article key={curso.id} className={Style.courseCard}>
                    <div className={Style.coverWrapper}>
                      <img
                        src={capa}
                        alt={curso.titulo}
                        className={Style.coverImg}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = fallbackCapa;
                        }}
                      />
                      <span className={Style.statusPillDone}>Certificado Disponível</span>
                    </div>
                    <div className={Style.cardBody}>
                      <div>
                        <h3 className={Style.courseTitle}>{curso.titulo}</h3>
                        <p className={Style.courseMeta}>
                          Carga horária: {certOficial?.cargaHoraria || curso.cargaHoraria || 1}h •{" "}
                          {certOficial?.nomeAutor ||
                            certOficial?.nomeInstrutor ||
                            curso.autor?.nome ||
                            "REMIXE"}
                        </p>
                        {certOficial?.codigoValidacao && (
                          <p
                            style={{
                              margin: "6px 0 0 0",
                              fontSize: "0.78rem",
                              fontWeight: "700",
                              color: "var(--rx-accent-text)",
                              fontFamily: "Consolas, monospace",
                            }}
                          >
                            Código: {certOficial.codigoValidacao} • Emitido em{" "}
                            {formatarData(certOficial.dataEmissao)}
                          </p>
                        )}
                      </div>
                      <div className={Style.cardFooter}>
                        <button
                          type="button"
                          className={Style.aboutBtn}
                          style={{ flex: 1, textAlign: "center", cursor: "pointer" }}
                          onClick={() =>
                            setCertificadoSelecionado({
                              curso,
                              matriculaId,
                              certificado: certOficial,
                              dataConclusao: certOficial?.dataEmissao || dataMatricula,
                              notaFinal:
                                certOficial?.notaFinal ??
                                (totalTentativasQuiz > 0 ? notaAtual : null),
                            })
                          }
                        >
                          Visualizar
                        </button>
                        {certOficial?.codigoValidacao && (
                          <button
                            type="button"
                            className={Style.certBtnCard}
                            style={{ flex: 1 }}
                            disabled={baixandoEste}
                            onClick={() =>
                              handleBaixarPdfDireto(certOficial, curso.titulo)
                            }
                          >
                            {baixandoEste ? "Gerando..." : "⬇ Baixar PDF"}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        )}

        {abaPrincipal === "favoritas" && (
          <div className={Style.twoColPanel}>
            <div className={Style.panelCard}>
              <h2 className={Style.panelTitle}>Aulas Favoritas ({favoritas.length})</h2>
              {favoritas.length === 0 ? (
                <p className={Style.courseMeta}>
                  Nenhuma aula favoritada ainda. Clique em "☆ Favoritar" dentro de qualquer aula no player.
                </p>
              ) : (
                <div className={Style.savedList}>
                  {favoritas.map((fav) => {
                    const matriculado = cursosMatriculadosIds.has(Number(fav.cursoId));
                    const urlAula = `/course?id=${fav.cursoId}&aula=${fav.recursoId}${
                      matriculado ? "" : "&origem=biblioteca"
                    }`;
                    return (
                      <div key={fav.recursoId} className={Style.savedItem}>
                        <div>
                          <strong style={{ fontSize: "14px", color: "var(--rx-text-primary)" }}>
                            {fav.recursoTitulo}
                          </strong>
                          <p className={Style.courseMeta}>{fav.cursoTitulo}</p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <Link to={urlAula} className={Style.openLessonLink}>
                            Abrir aula ➔
                          </Link>
                          <button
                            type="button"
                            onClick={() => removerFavorita(fav.recursoId)}
                            title="Remover das favoritas"
                            style={{
                              background: "none",
                              border: "1px solid var(--rx-border-subtle)",
                              borderRadius: "8px",
                              padding: "4px 8px",
                              color: "var(--rx-text-muted)",
                              cursor: "pointer",
                              fontSize: "0.78rem",
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={Style.panelCard}>
              <h2 className={Style.panelTitle}>Minhas Anotações ({notasLista.length})</h2>
              {notasLista.length === 0 ? (
                <p className={Style.courseMeta}>
                  Suas anotações escritas dentro das aulas aparecerão aqui para revisão rápida.
                </p>
              ) : (
                <div className={Style.savedList}>
                  {notasLista.map((nota) => {
                    const matriculado = cursosMatriculadosIds.has(Number(nota.cursoId));
                    const urlAula = `/course?id=${nota.cursoId}&aula=${nota.recursoId}${
                      matriculado ? "" : "&origem=biblioteca"
                    }`;
                    return (
                      <div key={nota.recursoId} className={Style.savedItem} style={{ alignItems: "flex-start" }}>
                        <div style={{ flex: 1 }}>
                          <strong style={{ fontSize: "14px", color: "var(--rx-text-primary)" }}>
                            {nota.recursoTitulo}
                          </strong>
                          <p className={Style.courseMeta}>{nota.cursoTitulo}</p>
                          <p className={Style.savedNoteText}>{nota.texto}</p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <Link to={urlAula} className={Style.openLessonLink}>
                            Ver aula
                          </Link>
                          <button
                            type="button"
                            onClick={() => removerNota(nota.recursoId)}
                            title="Excluir anotação"
                            style={{
                              background: "none",
                              border: "1px solid var(--rx-border-subtle)",
                              borderRadius: "8px",
                              padding: "4px 8px",
                              color: "var(--rx-text-muted)",
                              cursor: "pointer",
                              fontSize: "0.78rem",
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {abaPrincipal === "conquistas" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className={Style.panelCard}>
              <h2 className={Style.panelTitle}>Medalhas & Conquistas</h2>
              <div className={Style.achievementsGrid}>
                {conquistas.map((badge) => (
                  <article
                    key={badge.id}
                    className={`${Style.badgeCard} ${
                      badge.desbloqueada ? Style.badgeCardUnlocked : ""
                    }`}
                  >
                    <span className={Style.badgeIcon}>{badge.icone}</span>
                    <h3 className={Style.badgeName}>
                      {badge.titulo}{badge.desbloqueada ? " ✓" : ""}
                    </h3>
                    <p className={Style.badgeDesc}>{badge.descricao}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className={Style.panelCard}>
              <h2 className={Style.panelTitle}>Histórico Recente de Quizzes</h2>
              {!gami?.historicoQuizzes || gami.historicoQuizzes.length === 0 ? (
                <p className={Style.courseMeta}>
                  Nenhum quiz respondido ainda. Acesse a aba Fixação nas aulas para ganhar XP.
                </p>
              ) : (
                <div className={Style.savedList}>
                  {gami.historicoQuizzes.map((h, i) => (
                    <div key={`${h.recursoId}_${i}`} className={Style.quizHistoryItem}>
                      <div>
                        <strong style={{ color: "var(--rx-text-primary)" }}>{h.tituloAula}</strong>
                        <span className={Style.courseMeta} style={{ marginLeft: "8px" }}>
                          • {h.cursoTitulo} ({formatarData(h.data)})
                        </span>
                      </div>
                      <span className={h.acertou ? Style.quizHitPill : Style.quizMissPill}>
                        {h.acertou ? "Acertou ✓" : "Foi para revisão"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {certificadoSelecionado && (
        <CertificadoModal
          curso={certificadoSelecionado.curso}
          usuario={usuario}
          matriculaId={certificadoSelecionado.matriculaId}
          certificado={certificadoSelecionado.certificado}
          dataConclusao={certificadoSelecionado.dataConclusao}
          notaFinal={certificadoSelecionado.notaFinal}
          onFechar={() => setCertificadoSelecionado(null)}
        />
      )}

      <Footer />
    </div>
  );
}

export default MeusCursos;
