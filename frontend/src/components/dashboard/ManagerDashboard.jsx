import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import Style from "./managerDashboard.module.css";
import { calcularMetricasGerais } from "./dashboardMetrics";
import { pluralizar, flexionar } from "../../utils/certificadosApi";

const RAIO_DONUT = 52;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO_DONUT;

function GraficoDonutRecursos({ mixRecursos, totalItens, totalAulas }) {
  let acumulado = 0;

  return (
    <div className={Style.donutLayout}>
      <div className={Style.donutSvgBox}>
        <svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-label="Distribuição de recursos multimodais gerados por IA">
          <circle
            cx="72"
            cy="72"
            r={RAIO_DONUT}
            fill="transparent"
            stroke="var(--rx-border-subtle)"
            strokeWidth="18"
          />
          {totalItens > 0 &&
            mixRecursos.map((item) => {
              if (item.total <= 0) return null;
              const comprimento = (item.total / totalItens) * CIRCUNFERENCIA;
              const dashOffset = -acumulado;
              acumulado += comprimento;
              return (
                <circle
                  key={item.id}
                  cx="72"
                  cy="72"
                  r={RAIO_DONUT}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth="18"
                  strokeDasharray={`${comprimento} ${CIRCUNFERENCIA}`}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 72 72)"
                />
              );
            })}
        </svg>
        <div className={Style.donutCenter}>
          <span className={Style.donutCenterNum}>{totalItens}</span>
          <span className={Style.donutCenterLabel}>
            {pluralizar(totalAulas, "aula", "aulas")}
          </span>
        </div>
      </div>

      <div className={Style.legendList}>
        {mixRecursos.map((item) => (
          <div key={item.id} className={Style.legendItem}>
            <div className={Style.legendLeft}>
              <span
                className={Style.legendDot}
                style={{ backgroundColor: item.color }}
              />
              <span className={Style.legendName}>{item.label}</span>
            </div>
            <span className={Style.legendCount}>{item.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ManagerDashboard({
  cursos,
  usuarios,
  matriculas,
  empresa,
  carregando,
  onEditarCurso,
  podeEditarConteudo = false,
  podeGerenciarFuncionarios = false,
}) {
  const metricas = useMemo(
    () => calcularMetricasGerais({ cursos, usuarios, matriculas, empresa }),
    [cursos, usuarios, matriculas, empresa]
  );

  const [modoManual, setModoManual] = useState(null);
  const modoBarras = modoManual || (metricas.totalMatriculas > 0 ? "alunos" : "prontidao");

  const topCursos = useMemo(() => {
    const copia = [...metricas.cursosAnalisados];
    copia.sort((a, b) => {
      if (modoBarras === "alunos") {
        return b.resumo.totalMatriculas - a.resumo.totalMatriculas || b.resumo.totalAulas - a.resumo.totalAulas;
      }
      return b.resumo.coberturaIaPercent - a.resumo.coberturaIaPercent || b.resumo.totalAulas - a.resumo.totalAulas;
    });
    return copia.slice(0, 5);
  }, [metricas.cursosAnalisados, modoBarras]);

  if (carregando) {
    return (
      <section className={Style.dashboardWrapper} aria-label="Indicadores do Gestor">
        <div className={Style.kpiGrid}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={Style.kpiCard}>
              <p className={Style.kpiLabel}>Carregando...</p>
              <p className={Style.kpiValue}>—</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className={Style.dashboardWrapper} aria-label="Dashboard de Gestão">
      {/* KPIs Executivos */}
      <div className={Style.kpiGrid}>
        <article className={Style.kpiCard}>
          <div className={Style.kpiTop}>
            <p className={Style.kpiLabel}>Cursos da Organização</p>
            <div className={`${Style.kpiIcon} ${Style.kpiIconGreen}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </div>
          </div>
          <div className={Style.kpiValueRow}>
            <p className={Style.kpiValue}>{metricas.cursosAtivos}</p>
            <span className={Style.kpiUnit}>
              {flexionar(metricas.cursosAtivos, "ativo", "ativos")} de {metricas.totalCursos}
            </span>
          </div>
          <div className={Style.kpiFooter}>
            <span className={Style.kpiSubtext}>
              {metricas.cargaHorariaTotal}h estimadas no catálogo
            </span>
            <span className={metricas.cursosPausados > 0 ? Style.kpiBadgeNeutral : Style.kpiBadgeGreen}>
              {metricas.cursosPausados > 0
                ? pluralizar(metricas.cursosPausados, "pausado", "pausados")
                : "100% publicados"}
            </span>
          </div>
        </article>

        <article className={Style.kpiCard}>
          <div className={Style.kpiTop}>
            <p className={Style.kpiLabel}>Aulas & Materiais IA</p>
            <div className={`${Style.kpiIcon} ${Style.kpiIconBlue}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
          </div>
          <div className={Style.kpiValueRow}>
            <p className={Style.kpiValue}>{metricas.totalAulas}</p>
            <span className={Style.kpiUnit}>
              {flexionar(metricas.totalAulas, "aula multimodal", "aulas multimodais")}
            </span>
          </div>
          <div className={Style.kpiFooter}>
            <span className={Style.kpiSubtext}>
              {pluralizar(metricas.totalItensMultimodais, "anexo", "anexos")} (vídeo, PDF, áudio, quiz)
            </span>
            <span className={Style.kpiBadgeBlue}>{metricas.coberturaGeralPercent}% prontidão</span>
          </div>
        </article>

        <article className={Style.kpiCard}>
          <div className={Style.kpiTop}>
            <p className={Style.kpiLabel}>Equipe & Capacidade</p>
            <div className={`${Style.kpiIcon} ${Style.kpiIconIndigo}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
          </div>
          <div className={Style.kpiValueRow}>
            <p className={Style.kpiValue}>{metricas.totalUsuarios}</p>
            <span className={Style.kpiUnit}>/ {pluralizar(metricas.limitePlano, "licença", "licenças")}</span>
          </div>
          <div className={Style.miniProgressTrack}>
            <div
              className={Style.miniProgressFill}
              style={{ width: `${Math.max(4, metricas.ocupacaoPlanoPercent)}%` }}
            />
          </div>
          <div className={Style.kpiFooter}>
            <span className={Style.kpiSubtext}>
              {pluralizar(metricas.usuariosAtivos, "usuário ativo", "usuários ativos")}
            </span>
            {podeGerenciarFuncionarios ? (
              <Link to="/Funcionarios" className={Style.kpiActionLink}>
                Gerenciar funcionários →
              </Link>
            ) : (
              <span className={Style.kpiBadgeNeutral}>Plano {metricas.nomePlano}</span>
            )}
          </div>
        </article>

        <article className={Style.kpiCard}>
          <div className={Style.kpiTop}>
            <p className={Style.kpiLabel}>Conclusão dos Alunos</p>
            <div className={`${Style.kpiIcon} ${Style.kpiIconAmber}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
          </div>
          <div className={Style.kpiValueRow}>
            <p className={Style.kpiValue}>
              {metricas.totalMatriculas > 0 ? `${metricas.taxaConclusaoMedia}%` : "0%"}
            </p>
            <span className={Style.kpiUnit}>
              {pluralizar(metricas.totalMatriculas, "matrícula", "matrículas")}
            </span>
          </div>
          <div className={Style.kpiFooter}>
            <span className={Style.kpiSubtext}>
              {metricas.totalMatriculas > 0
                ? `${pluralizar(metricas.matriculasConcluidas, "concluída", "concluídas")} • ${metricas.matriculasEmAndamento} em curso`
                : "Aguardando primeiros alunos"}
            </span>
            <span className={metricas.totalMatriculas > 0 ? Style.kpiBadgeGreen : Style.kpiBadgeNeutral}>
              {metricas.totalMatriculas > 0 ? "Em acompanhamento" : "Sem acessos"}
            </span>
          </div>
        </article>
      </div>

      {/* Painéis Visuais (Gráficos) */}
      <div className={Style.chartsGrid}>
        {/* Painel 1: Barras por Curso */}
        <article className={Style.chartCard}>
          <div className={Style.chartHeader}>
            <div>
              <h3 className={Style.chartTitle}>Desempenho por Curso</h3>
              <p className={Style.chartSubtitle}>
                {modoBarras === "alunos"
                  ? "Taxa média de conclusão nas matrículas"
                  : podeEditarConteudo
                  ? "Completude dos materiais gerados pela IA (clique para editar)"
                  : "Completude dos materiais gerados pela IA"}
              </p>
            </div>
            <div className={Style.modeSwitch} role="tablist" aria-label="Modo de visualização por curso">
              <button
                type="button"
                className={`${Style.modeBtn} ${modoBarras === "prontidao" ? Style.modeBtnActive : ""}`}
                onClick={() => setModoManual("prontidao")}
              >
                Materiais IA
              </button>
              <button
                type="button"
                className={`${Style.modeBtn} ${modoBarras === "alunos" ? Style.modeBtnActive : ""}`}
                onClick={() => setModoManual("alunos")}
              >
                Conclusão
              </button>
            </div>
          </div>

          {topCursos.length === 0 ? (
            <p className={Style.chartSubtitle}>Nenhum curso cadastrado ainda.</p>
          ) : (
            <div className={Style.barList}>
              {topCursos.map((curso) => {
                const percentual =
                  modoBarras === "alunos"
                    ? curso.resumo.mediaProgresso
                    : curso.resumo.coberturaIaPercent;
                const setores =
                  Array.isArray(curso.visibilidade) && curso.visibilidade.length > 0
                    ? curso.visibilidade.join(", ")
                    : "Todos os setores";
                return (
                  <button
                    key={curso.id}
                    type="button"
                    className={Style.barRowBtn}
                    onClick={() => podeEditarConteudo && onEditarCurso?.(curso)}
                    style={!podeEditarConteudo ? { cursor: "default" } : undefined}
                    title={podeEditarConteudo ? "Clique para configurar este curso" : curso.titulo}
                  >
                    <div className={Style.barRowTop}>
                      <span className={Style.barRowTitle}>{curso.titulo}</span>
                      <span className={Style.barRowValue}>
                        {modoBarras === "alunos"
                          ? `${percentual}% (${pluralizar(curso.resumo.totalMatriculas, "aluno", "alunos")})`
                          : `${percentual}% IA`}
                      </span>
                    </div>
                    <div className={Style.barTrack}>
                      <div
                        className={modoBarras === "alunos" ? Style.barFillBlue : Style.barFillGreen}
                        style={{ width: `${Math.max(percentual > 0 ? 4 : 0, percentual)}%` }}
                      />
                    </div>
                    <div className={Style.barRowMeta}>
                      <span>
                        {pluralizar(curso.resumo.totalAulas, "aula", "aulas")} • {curso.ativo === false ? "Pausado" : "Ativo"}
                      </span>
                      <span>{setores}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        {/* Painel 2: Donut Mix de Recursos */}
        <article className={Style.chartCard}>
          <div className={Style.chartHeader}>
            <div>
              <h3 className={Style.chartTitle}>Matriz Multimodal IA</h3>
              <p className={Style.chartSubtitle}>
                Distribuição de formatos ativos nas aulas
              </p>
            </div>
          </div>

          <GraficoDonutRecursos
            mixRecursos={metricas.mixRecursos}
            totalItens={metricas.totalItensMultimodais}
            totalAulas={metricas.totalAulas}
          />
        </article>

        {/* Painel 3: Departamentos */}
        <article className={Style.chartCard}>
          <div className={Style.chartHeader}>
            <div>
              <h3 className={Style.chartTitle}>Alcance por Departamento</h3>
              <p className={Style.chartSubtitle}>
                Colaboradores e cursos liberados por setor
              </p>
            </div>
            {podeGerenciarFuncionarios && (
              <Link to="/Funcionarios" className={Style.kpiActionLink}>
                Ver equipe →
              </Link>
            )}
          </div>

          <div className={Style.deptList}>
            {metricas.porDepartamento.map((dept) => (
              <div key={dept.codigo} className={Style.deptRow}>
                <div className={Style.deptTop}>
                  <span className={Style.deptName}>{dept.nome}</span>
                  <span className={Style.deptTag}>
                    {dept.colaboradores} colab.
                  </span>
                </div>
                <div className={Style.deptMetrics}>
                  <span>
                    {pluralizar(dept.cursosAcessiveis, "curso visível", "cursos visíveis")}
                    {dept.cursosDirecionados > 0
                      ? ` (${pluralizar(dept.cursosDirecionados, "exclusivo", "exclusivos")})`
                      : ""}
                  </span>
                  <span>
                    {dept.mediaConclusao !== null
                      ? `${dept.mediaConclusao}% concl.`
                      : `${dept.totalMatriculas} matr.`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

export default ManagerDashboard;
