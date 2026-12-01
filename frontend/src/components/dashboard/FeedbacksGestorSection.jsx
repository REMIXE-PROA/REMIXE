import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Style from "./feedbacksGestor.module.css";
import {
  CATEGORIAS_REPORTE,
  MAPA_CATEGORIAS,
  ROTULOS_ABA_ORIGEM,
  STATUS_REPORTE_META,
  atualizarStatusReporteGestor,
  formatarDataHoraCurta,
} from "../../utils/feedbacksApi";
import { ROTULOS_DEPARTAMENTO } from "./dashboardMetrics";
import { pluralizar, flexionar } from "../../utils/certificadosApi";

function renderEstrelasTexto(nota) {
  const n = Math.max(0, Math.min(5, Number(nota) || 0));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function FeedbacksGestorSection({
  painelFeedbacks,
  cursos = [],
  usuarioId,
  carregando = false,
  somenteLeitura = false,
  onEditarCurso,
  onAtualizarPainel,
}) {
  const [aba, setAba] = useState("reportes");
  const [filtroStatus, setFiltroStatus] = useState("pendentes");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");
  const [filtroCursoId, setFiltroCursoId] = useState("TODOS");
  const [filtroFaixaNota, setFiltroFaixaNota] = useState("TODAS");
  const [observacoesEdicao, setObservacoesEdicao] = useState({});
  const [atualizandoId, setAtualizandoId] = useState(null);
  const [erroAcao, setErroAcao] = useState("");

  const resumo = useMemo(
    () =>
      painelFeedbacks?.resumo || {
        mediaGeral: 0,
        totalAvaliacoes: 0,
        distribuicaoNotas: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        totalReportes: 0,
        reportesAbertos: 0,
        reportesEmAnalise: 0,
        reportesResolvidos: 0,
        reportesDescartados: 0,
      },
    [painelFeedbacks]
  );

  const resumoPorCurso = useMemo(
    () => painelFeedbacks?.resumoPorCurso || [],
    [painelFeedbacks]
  );
  const avaliacoes = useMemo(
    () => painelFeedbacks?.avaliacoes || [],
    [painelFeedbacks]
  );
  const reportes = useMemo(
    () => painelFeedbacks?.reportes || [],
    [painelFeedbacks]
  );

  const pendentesCount =
    Number(resumo.reportesAbertos || 0) + Number(resumo.reportesEmAnalise || 0);

  const cursosPorId = useMemo(
    () => new Map(cursos.map((c) => [c.id, c])),
    [cursos]
  );

  const reportesFiltrados = useMemo(() => {
    return reportes.filter((rep) => {
      if (
        filtroStatus === "pendentes" &&
        rep.status !== "ABERTO" &&
        rep.status !== "EM_ANALISE"
      ) {
        return false;
      }
      if (
        filtroStatus !== "todos" &&
        filtroStatus !== "pendentes" &&
        rep.status !== filtroStatus
      ) {
        return false;
      }
      if (filtroCategoria !== "TODAS" && rep.categoria !== filtroCategoria) {
        return false;
      }
      if (
        filtroCursoId !== "TODOS" &&
        String(rep.cursoId) !== String(filtroCursoId)
      ) {
        return false;
      }
      return true;
    });
  }, [reportes, filtroStatus, filtroCategoria, filtroCursoId]);

  const avaliacoesFiltradas = useMemo(() => {
    return avaliacoes.filter((av) => {
      if (
        filtroCursoId !== "TODOS" &&
        String(av.cursoId) !== String(filtroCursoId)
      ) {
        return false;
      }
      if (filtroFaixaNota === "BAIXAS" && Number(av.nota) > 3) {
        return false;
      }
      if (filtroFaixaNota === "ALTAS" && Number(av.nota) < 4) {
        return false;
      }
      return true;
    });
  }, [avaliacoes, filtroCursoId, filtroFaixaNota]);

  const alterarStatus = async (rep, novoStatus) => {
    if (!usuarioId) return;
    setErroAcao("");
    setAtualizandoId(rep.id);
    try {
      const obs =
        observacoesEdicao[rep.id] !== undefined
          ? observacoesEdicao[rep.id]
          : rep.observacaoGestor || "";
      await atualizarStatusReporteGestor(rep.id, {
        usuarioGestorId: usuarioId,
        status: novoStatus,
        observacaoGestor: obs,
      });
      await onAtualizarPainel?.();
    } catch (err) {
      setErroAcao(err.message || "Não foi possível atualizar o status do reporte.");
    } finally {
      setAtualizandoId(null);
    }
  };

  const distribuicao = resumo.distribuicaoNotas || {};
  const maxQtdEstrela = Math.max(
    1,
    ...[5, 4, 3, 2, 1].map((n) => Number(distribuicao[n] || distribuicao[String(n)] || 0))
  );

  return (
    <section
      id="painel-feedbacks-gestor"
      className={Style.sectionWrapper}
      aria-label="Avaliações das aulas e reportes de erro dos alunos"
    >
      <div className={Style.panelCard}>
        <div className={Style.headerRow}>
          <div>
            <h2 className={Style.title}>Avaliações das Aulas &amp; Reportes de Erros</h2>
            <p className={Style.subtitle}>
              Monitore notas/comentários dos colaboradores e resolva rapidamente questões confusas, PDFs quebrados ou falhas de mídia.
            </p>
          </div>

          <div className={Style.tabSwitch} role="tablist" aria-label="Visões de feedback">
            <button
              type="button"
              role="tab"
              aria-selected={aba === "reportes"}
              className={`${Style.tabBtn} ${aba === "reportes" ? Style.tabBtnActive : ""}`}
              onClick={() => setAba("reportes")}
            >
              ⚑ Reportes de Erros
              <span
                className={
                  pendentesCount > 0 ? Style.countBadgeAlert : Style.countBadgeNeutral
                }
              >
                {pendentesCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === "avaliacoes"}
              className={`${Style.tabBtn} ${aba === "avaliacoes" ? Style.tabBtnActive : ""}`}
              onClick={() => setAba("avaliacoes")}
            >
              ⭐ Avaliações das Aulas
              <span className={Style.countBadgeNeutral}>{resumo.totalAvaliacoes}</span>
            </button>
          </div>
        </div>

        <div className={Style.summaryStrip}>
          <div className={Style.miniMetricCard}>
            <p className={Style.miniMetricLabel}>Reportes Pendentes</p>
            <p
              className={Style.miniMetricValue}
              style={{ color: pendentesCount > 0 ? "var(--rx-red-text)" : "var(--rx-accent-text)" }}
            >
              {carregando ? "—" : pendentesCount}
            </p>
            <p className={Style.miniMetricSub}>
              {pluralizar(resumo.reportesAbertos, "aberto", "abertos")} • {resumo.reportesEmAnalise} em análise
            </p>
          </div>

          <div className={Style.miniMetricCard}>
            <p className={Style.miniMetricLabel}>Reportes Tratados</p>
            <p className={Style.miniMetricValue}>
              {carregando ? "—" : resumo.reportesResolvidos}
            </p>
            <p className={Style.miniMetricSub}>
              {flexionar(resumo.reportesResolvidos, "resolvido", "resolvidos")} •{" "}
              {pluralizar(resumo.reportesDescartados, "descartado", "descartados")}
            </p>
          </div>

          <div className={Style.miniMetricCard}>
            <p className={Style.miniMetricLabel}>Nota Média Geral</p>
            <p className={Style.miniMetricValue}>
              {carregando
                ? "—"
                : resumo.totalAvaliacoes > 0
                ? `${Number(resumo.mediaGeral).toFixed(1)} ★`
                : "Sem notas"}
            </p>
            <p className={Style.miniMetricSub}>
              {pluralizar(resumo.totalAvaliacoes, "avaliação recebida", "avaliações recebidas")}
            </p>
          </div>

          <div className={Style.miniMetricCard}>
            <p className={Style.miniMetricLabel}>Distribuição</p>
            <div className={Style.distList}>
              {[5, 4, 3, 2, 1].map((n) => {
                const qtd = Number(distribuicao[n] || distribuicao[String(n)] || 0);
                const pct = Math.round((qtd / maxQtdEstrela) * 100);
                return (
                  <div key={n} className={Style.distRow}>
                    <span style={{ width: "22px" }}>{n}★</span>
                    <div className={Style.distTrack}>
                      <div
                        className={Style.distFill}
                        style={{ width: `${qtd > 0 ? Math.max(6, pct) : 0}%` }}
                      />
                    </div>
                    <span style={{ width: "20px", textAlign: "right" }}>{qtd}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {erroAcao && <div className={Style.errorMsg}>{erroAcao}</div>}

        {aba === "reportes" ? (
          <>
            <div className={Style.toolbar}>
              <div className={Style.filterPills}>
                {[
                  { id: "pendentes", label: `Pendentes (${pendentesCount})` },
                  { id: "todos", label: `Todos (${reportes.length})` },
                  { id: "ABERTO", label: `Abertos (${resumo.reportesAbertos})` },
                  { id: "EM_ANALISE", label: `Em análise (${resumo.reportesEmAnalise})` },
                  { id: "RESOLVIDO", label: `Resolvidos (${resumo.reportesResolvidos})` },
                  { id: "DESCARTADO", label: `Descartados (${resumo.reportesDescartados})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`${Style.pillBtn} ${
                      filtroStatus === f.id ? Style.pillBtnActive : ""
                    }`}
                    onClick={() => setFiltroStatus(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className={Style.selectControls}>
                <select
                  className={Style.filterSelect}
                  value={filtroCursoId}
                  onChange={(e) => setFiltroCursoId(e.target.value)}
                  aria-label="Filtrar reportes por curso"
                >
                  <option value="TODOS">Todos os cursos</option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titulo}
                    </option>
                  ))}
                </select>

                <select
                  className={Style.filterSelect}
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  aria-label="Filtrar reportes por categoria"
                >
                  <option value="TODAS">Todas as categorias</option>
                  {CATEGORIAS_REPORTE.map((cat) => (
                    <option key={cat.valor} value={cat.valor}>
                      {cat.icone} {cat.rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {reportesFiltrados.length === 0 ? (
              <div className={Style.emptyBox}>
                {reportes.length === 0
                  ? "Nenhum erro foi reportado pelos alunos até o momento."
                  : "Nenhum reporte encontrado com os filtros selecionados."}
              </div>
            ) : (
              <div className={Style.cardsList}>
                {reportesFiltrados.map((rep) => {
                  const st = STATUS_REPORTE_META[rep.status] || {
                    rotulo: rep.status,
                    classe: "statusAberto",
                  };
                  const cat = MAPA_CATEGORIAS[rep.categoria] || {
                    icone: "⚑",
                    rotulo: rep.categoria,
                  };
                  const abaLabel = ROTULOS_ABA_ORIGEM[rep.abaOrigem] || rep.abaOrigem;
                  const cursoObj = cursosPorId.get(rep.cursoId);
                  const emAtualizacao = atualizandoId === rep.id;
                  const obsValor =
                    observacoesEdicao[rep.id] !== undefined
                      ? observacoesEdicao[rep.id]
                      : rep.observacaoGestor || "";
                  const deptLabel =
                    ROTULOS_DEPARTAMENTO[rep.alunoDepartamento] ||
                    rep.alunoDepartamento ||
                    "Sem setor";

                  return (
                    <article
                      key={rep.id}
                      className={`${Style.reportCard} ${
                        rep.status === "ABERTO"
                          ? Style.reportCardOpen
                          : rep.status === "EM_ANALISE"
                          ? Style.reportCardAnalise
                          : ""
                      }`}
                    >
                      <div className={Style.reportCardTop}>
                        <div className={Style.badgesGroup}>
                          <span className={`${Style.statusBadge} ${Style[st.classe]}`}>
                            {st.rotulo}
                          </span>
                          <span className={Style.catBadge}>
                            {cat.icone} {cat.rotulo}
                          </span>
                          {abaLabel && (
                            <span className={Style.originBadge}>Aba: {abaLabel}</span>
                          )}
                        </div>
                        <span style={{ fontSize: "0.76rem", color: "var(--rx-text-soft)" }}>
                          {formatarDataHoraCurta(rep.criadoEm)}
                        </span>
                      </div>

                      <div className={Style.metaLine}>
                        <strong>{rep.cursoTitulo}</strong> •{" "}
                        {rep.ordemAula ? `Aula ${rep.ordemAula}: ` : ""}
                        {rep.recursoTitulo}
                        <br />
                        Enviado por <strong>{rep.alunoNome}</strong> ({deptLabel}
                        {rep.alunoEmail ? ` • ${rep.alunoEmail}` : ""})
                      </div>

                      {rep.enunciadoQuestao && (
                        <div className={Style.questionQuote}>
                          <strong>Questão sinalizada:</strong> {rep.enunciadoQuestao}
                        </div>
                      )}

                      <p className={Style.reportDesc}>{rep.descricao}</p>

                      {rep.observacaoGestor && (
                        <div className={Style.existingReply}>
                          <strong>Resposta registrada:</strong> {rep.observacaoGestor}
                          {rep.resolvidoPorNome && (
                            <span>
                              {" "}
                              — por {rep.resolvidoPorNome} em{" "}
                              {formatarDataHoraCurta(rep.resolvidoEm)}
                            </span>
                          )}
                        </div>
                      )}

                      <div className={Style.actionPanel}>
                        {!somenteLeitura && (
                          <input
                            type="text"
                            className={Style.obsInput}
                            value={obsValor}
                            onChange={(e) =>
                              setObservacoesEdicao((prev) => ({
                                ...prev,
                                [rep.id]: e.target.value,
                              }))
                            }
                            placeholder="Escreva uma nota/retorno sobre a correção (visível também para o aluno)..."
                          />
                        )}

                        <div className={Style.actionButtonsRow}>
                          {!somenteLeitura ? (
                            <div className={Style.statusActions}>
                              {rep.status === "ABERTO" && (
                                <button
                                  type="button"
                                  className={Style.btnAnalise}
                                  disabled={emAtualizacao}
                                  onClick={() => alterarStatus(rep, "EM_ANALISE")}
                                >
                                  Em análise
                                </button>
                              )}
                              {(rep.status === "ABERTO" || rep.status === "EM_ANALISE") && (
                                <>
                                  <button
                                    type="button"
                                    className={Style.btnResolver}
                                    disabled={emAtualizacao}
                                    onClick={() => alterarStatus(rep, "RESOLVIDO")}
                                  >
                                    ✓ Marcar resolvido
                                  </button>
                                  <button
                                    type="button"
                                    className={Style.btnDescartar}
                                    disabled={emAtualizacao}
                                    onClick={() => alterarStatus(rep, "DESCARTADO")}
                                  >
                                    Descartar
                                  </button>
                                </>
                              )}
                              {(rep.status === "RESOLVIDO" ||
                                rep.status === "DESCARTADO") && (
                                <button
                                  type="button"
                                  className={Style.btnReabrir}
                                  disabled={emAtualizacao}
                                  onClick={() => alterarStatus(rep, "ABERTO")}
                                >
                                  Reabrir reporte
                                </button>
                              )}
                              {rep.status === "EM_ANALISE" && (
                                <button
                                  type="button"
                                  className={Style.btnDescartar}
                                  disabled={emAtualizacao}
                                  onClick={() => alterarStatus(rep, "ABERTO")}
                                >
                                  Voltar para aberto
                                </button>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: "0.76rem", color: "var(--rx-text-soft)", fontWeight: 600 }}>
                              Modo espectador (somente leitura)
                            </span>
                          )}

                          <div className={Style.statusActions}>
                            {!somenteLeitura && cursoObj && onEditarCurso && (
                              <button
                                type="button"
                                className={Style.btnSec}
                                onClick={() => onEditarCurso(cursoObj)}
                              >
                                Configurar curso
                              </button>
                            )}
                            <Link
                              to={`/course?id=${rep.cursoId}&aula=${rep.recursoId}&preview=gestor${
                                rep.abaOrigem ? `&modo=${rep.abaOrigem}` : ""
                              }`}
                              className={Style.btnSec}
                            >
                              Ver aula ↗
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {resumoPorCurso.length > 0 && (
              <div className={Style.courseSummaryGrid}>
                {resumoPorCurso.map((rc) => {
                  const selecionado = String(filtroCursoId) === String(rc.cursoId);
                  return (
                    <button
                      key={rc.cursoId}
                      type="button"
                      className={`${Style.courseSummaryChip} ${
                        selecionado ? Style.courseSummaryChipActive : ""
                      }`}
                      onClick={() =>
                        setFiltroCursoId((atual) =>
                          String(atual) === String(rc.cursoId)
                            ? "TODOS"
                            : String(rc.cursoId)
                        )
                      }
                    >
                      <span className={Style.courseChipTitle}>{rc.cursoTitulo}</span>
                      <div className={Style.courseChipStats}>
                        <span>
                          {rc.totalAvaliacoes > 0
                            ? `⭐ ${Number(rc.mediaNota).toFixed(1)} (${rc.totalAvaliacoes})`
                            : "Sem notas"}
                        </span>
                        {rc.reportesAbertos > 0 && (
                          <span style={{ color: "#B91C1C", fontWeight: "700" }}>
                            ⚑ {pluralizar(rc.reportesAbertos, "aberto", "abertos")}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className={Style.toolbar}>
              <div className={Style.filterPills}>
                {[
                  { id: "TODAS", label: `Todas (${avaliacoes.length})` },
                  { id: "BAIXAS", label: "Críticas (1–3★)" },
                  { id: "ALTAS", label: "Positivas (4–5★)" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`${Style.pillBtn} ${
                      filtroFaixaNota === f.id ? Style.pillBtnActive : ""
                    }`}
                    onClick={() => setFiltroFaixaNota(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className={Style.selectControls}>
                <select
                  className={Style.filterSelect}
                  value={filtroCursoId}
                  onChange={(e) => setFiltroCursoId(e.target.value)}
                  aria-label="Filtrar avaliações por curso"
                >
                  <option value="TODOS">Todos os cursos</option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {avaliacoesFiltradas.length === 0 ? (
              <div className={Style.emptyBox}>
                {avaliacoes.length === 0
                  ? "Nenhuma aula recebeu avaliação dos colaboradores ainda."
                  : "Nenhuma avaliação encontrada com os filtros selecionados."}
              </div>
            ) : (
              <div className={Style.cardsList}>
                {avaliacoesFiltradas.map((av) => {
                  const deptLabel =
                    ROTULOS_DEPARTAMENTO[av.alunoDepartamento] ||
                    av.alunoDepartamento ||
                    "Sem setor";

                  return (
                    <article key={av.id} className={Style.reportCard}>
                      <div className={Style.reportCardTop}>
                        <div className={Style.badgesGroup}>
                          <span
                            className={Style.starsVisual}
                            aria-label={`${av.nota} de 5 estrelas`}
                          >
                            {renderEstrelasTexto(av.nota)}
                          </span>
                          <span className={Style.catBadge}>{av.nota}/5</span>
                        </div>
                        <span style={{ fontSize: "0.76rem", color: "var(--rx-text-soft)" }}>
                          {formatarDataHoraCurta(av.atualizadoEm)}
                        </span>
                      </div>

                      <div className={Style.metaLine}>
                        <strong>{av.cursoTitulo}</strong> •{" "}
                        {av.ordemAula ? `Aula ${av.ordemAula}: ` : ""}
                        {av.recursoTitulo}
                        <br />
                        Avaliado por <strong>{av.alunoNome}</strong> ({deptLabel})
                      </div>

                      {av.comentario ? (
                        <p className={Style.evalComment}>{av.comentario}</p>
                      ) : (
                        <p
                          className={Style.evalComment}
                          style={{ color: "#94A3B8", fontStyle: "italic" }}
                        >
                          Colaborador atribuiu nota sem comentário adicional.
                        </p>
                      )}

                      <div className={Style.actionButtonsRow}>
                        <span />
                        <Link
                          to={`/course?id=${av.cursoId}&aula=${av.recursoId}`}
                          className={Style.btnSec}
                        >
                          Ver aula ↗
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default FeedbacksGestorSection;
