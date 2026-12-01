import { useState, useEffect, useMemo } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import Style from "../components/css/presentation.module.css";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import PythonBasico from "../assets/pythonBasico.png";
import DesenvolvimentoWeb from "../assets/desenvolvimentoWeb.png";
import JavaScript from "../assets/javaScript.png";
import devImage from "../assets/devImg.png";
import ReactImg from "../assets/react.png";
import GitHub from "../assets/gitHub.png";
import {
  lerUsuarioLogado,
  montarMapaProgressoUsuario,
  obterAulasVisiveis,
  obterProximaAulaCurso,
  avaliarValidadeCurso,
  usuarioPodeAcessarCurso,
} from "../utils/progressoCurso";
import { ROTULOS_DEPARTAMENTO } from "../utils/usuarioUtils";
import { pluralizar } from "../utils/certificadosApi";
import { URL_BACKEND, resolverUrlMidia } from "../utils/apiConfig";
const IMAGENS_CAPA = [
  PythonBasico,
  DesenvolvimentoWeb,
  JavaScript,
  devImage,
  ReactImg,
  GitHub,
];

function descreverRecursosDaAula(recurso) {
  if (!recurso) return "Conteúdo interativo";
  if (recurso.nomeModulo) return recurso.nomeModulo;

  const itens = [];
  if (recurso.urlVideoOriginal || recurso.urlArquivo) itens.push("Vídeo");
  if (recurso.urlSlides) itens.push("Apresentação");
  if (recurso.urlAudioResumo || recurso.urlPdfResumo || recurso.resumoAula) {
    itens.push("Resumo");
  }
  if (recurso.urlPdfTranscricao) itens.push("Documentação");
  itens.push("Tutor IA");
  itens.push("Fixação");

  return itens.join(" • ");
}

function Presentation() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cursoIdParam = searchParams.get("id");
  const [usuario] = useState(lerUsuarioLogado);

  const [curso, setCurso] = useState(null);
  const [progCurso, setProgCurso] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [matriculando, setMatriculando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let cancelado = false;

    const carregar = async () => {
      try {
        let dadosCurso = null;

        const nivelUsuario = String(usuario?.nivelAcesso || "").toUpperCase();
        const podeVerInativos =
          nivelUsuario === "ADMIN" ||
          nivelUsuario === "SUPER_ADMIN";
        const empresaId = usuario?.empresa?.id;

        if (cursoIdParam) {
          const res = await fetch(`${URL_BACKEND}/cursos/${cursoIdParam}`);
          if (res.ok) {
            dadosCurso = await res.json();
          }
        } else {
          const endpointLista = empresaId
            ? `${URL_BACKEND}/cursos/empresa/${empresaId}?apenasAtivos=true`
            : `${URL_BACKEND}/cursos?apenasAtivos=true`;
          const res = await fetch(endpointLista);
          if (res.ok) {
            const lista = await res.json();
            if (Array.isArray(lista) && lista.length > 0) {
              dadosCurso = lista[0];
            }
          }
        }

        if (dadosCurso && !usuarioPodeAcessarCurso(usuario, dadosCurso)) {
          if (!cancelado) {
            setErro("Você não tem permissão para acessar este curso ou ele pertence a outra organização.");
            setCarregando(false);
          }
          return;
        }

        if (dadosCurso && dadosCurso.ativo === false && !podeVerInativos) {
          if (!cancelado) {
            setErro("Este curso ainda está em revisão pela equipe de gestão e não foi publicado.");
            setCarregando(false);
          }
          return;
        }

        if (!dadosCurso) {
          if (!cancelado) {
            setErro("Curso não encontrado para exibição.");
            setCarregando(false);
          }
          return;
        }

        let matriculas = [];
        if (usuario?.id) {
          try {
            const resMat = await fetch(`${URL_BACKEND}/matriculas/aluno/${usuario.id}`);
            if (resMat.ok) {
              matriculas = await resMat.json();
            }
          } catch (errMat) {
            console.warn("Não foi possível consultar matrículas:", errMat);
          }
        }

        if (!cancelado) {
          const mapa = montarMapaProgressoUsuario(
            usuario?.id,
            [dadosCurso],
            Array.isArray(matriculas) ? matriculas : []
          );
          setCurso(dadosCurso);
          setProgCurso(mapa.get(dadosCurso.id) || null);
          setCarregando(false);
        }
      } catch (e) {
        console.error("Erro ao carregar apresentação do curso:", e);
        if (!cancelado) {
          setErro("Não foi possível carregar os detalhes do curso no momento. Tente novamente.");
          setCarregando(false);
        }
      }
    };

    carregar();
    return () => {
      cancelado = true;
    };
  }, [cursoIdParam, usuario]);

  const aulas = useMemo(() => (curso ? obterAulasVisiveis(curso) : []), [curso]);
  const proximaInfo = useMemo(
    () => (curso ? obterProximaAulaCurso(curso, progCurso?.concluidasIds) : null),
    [curso, progCurso]
  );

  const capaFallbackIndex = curso?.id ? Number(curso.id) % IMAGENS_CAPA.length : 0;
  const capaFallback = IMAGENS_CAPA[capaFallbackIndex] || PythonBasico;

  const visibilidade = Array.isArray(curso?.visibilidade) ? curso.visibilidade : [];
  const rotuloCategoria =
    visibilidade.length > 0
      ? `Trilha corporativa • ${visibilidade
          .map((d) => ROTULOS_DEPARTAMENTO[d] || d)
          .join(" / ")}`
      : curso?.empresa?.nomeFantasia
      ? `Formação corporativa • ${curso.empresa.nomeFantasia}`
      : "Formação corporativa REMIXE";

  const resumoIntroHero =
    curso?.subDescricao ||
    curso?.descricao ||
    "Curso estruturado na metodologia multimodal REMIXE com vídeo, apresentação, resumo, documentação, tutor com IA e fixação prática.";

  const descricaoCompleta =
    curso?.descricao ||
    curso?.subDescricao ||
    "Trilha adaptativa desenvolvida para capacitação corporativa prática, permitindo consumir o conteúdo no formato ideal para o seu ritmo de aprendizado.";

  const horas = curso?.cargaHoraria || 1;
  const matriculado = Boolean(progCurso?.matriculaId);
  const iniciado = Boolean(matriculado && progCurso.progresso > 0);
  const concluido = Boolean(matriculado && progCurso.progresso >= 100);

  const urlIniciar = curso
    ? `/course?id=${curso.id}${
        proximaInfo?.aula?.id && iniciado && !concluido
          ? `&aula=${proximaInfo.aula.id}`
          : ""
      }`
    : "/selecaoCurso";

  const validade = useMemo(
    () => (curso ? avaliarValidadeCurso(curso, progCurso?.dataMatricula, concluido) : null),
    [curso, progCurso, concluido]
  );

  const realizarMatricula = async () => {
    if (!curso?.id || !usuario?.id || matriculando) return;
    setMatriculando(true);
    setErro("");
    try {
      const resp = await fetch(`${URL_BACKEND}/matriculas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alunoId: usuario.id,
          cursoId: curso.id,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.erro || "Não foi possível realizar a matrícula neste curso.");
      }
      navigate(`/course?id=${curso.id}`);
    } catch (e) {
      setErro(e.message || "Erro ao realizar matrícula.");
    } finally {
      setMatriculando(false);
    }
  };

  const rotuloCta = validade?.naoIniciou
    ? "Turma em breve"
    : validade?.bloqueado
    ? "Turma encerrada"
    : !matriculado
    ? matriculando
      ? "Matriculando..."
      : "✓ Matricular-se no Curso"
    : concluido
    ? "Revisar curso"
    : iniciado
    ? "Continuar curso"
    : "Iniciar aulas";

  return (
    <div className={Style.pageWrapper}>
      <Header />

      <main className={Style.pageMain}>
        {carregando && <div className={Style.skeletonHero} />}

        {!carregando && erro && (
          <div className={`${Style.stateCard} ${Style.stateCardError}`}>
            <p style={{ margin: "0 0 14px 0" }}>{erro}</p>
            <Link to="/selecaoCurso" className={Style.backLink}>
              ← Voltar para cursos
            </Link>
          </div>
        )}

        {!carregando && !erro && curso && (
          <>
            {/* CARD PRINCIPAL DE APRESENTAÇÃO */}
            <section className={Style.heroCard}>
              <div className={Style.heroTextCol}>
                <div className={Style.heroBadgesRow}>
                  <span className={Style.categoryPill}>
                    <span className={Style.categoryDot} aria-hidden="true" />
                    <span>{rotuloCategoria}</span>
                  </span>

                  {validade && (
                    <span
                      className={`${Style.validityPill} ${
                        validade.bloqueado ? Style.validityPillExpired : ""
                      }`}
                    >
                      <span>{validade.bloqueado ? "⏱" : "📅"}</span>
                      <span>{validade.resumo}</span>
                    </span>
                  )}
                </div>

                <h1 className={Style.heroTitle}>{curso.titulo}</h1>

                <p className={Style.heroDescription}>{resumoIntroHero}</p>

                {validade?.bloqueado && (
                  <div className={Style.validityBanner}>
                    {validade.naoIniciou
                      ? `As matrículas para ${validade.nomeTurma} estarão disponíveis a partir de ${validade.badgeTexto.replace("Abre em ", "")}.`
                      : `O período de validade para ${validade.nomeTurma} foi encerrado. Novas inscrições e continuações não estão mais abertas nesta turma.`}
                  </div>
                )}

                <div className={Style.heroActions}>
                  {validade?.bloqueado ? (
                    <span className={Style.ctaButtonDisabled}>{rotuloCta}</span>
                  ) : matriculado ? (
                    <Link to={urlIniciar} className={Style.ctaButton}>
                      <span>{rotuloCta}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={realizarMatricula}
                      disabled={matriculando}
                      className={Style.ctaButton}
                      style={{ border: "none", cursor: "pointer" }}
                    >
                      <span>{rotuloCta}</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  )}

                  <Link to="/selecaoCurso" className={Style.backLink}>
                    ← Voltar ao catálogo
                  </Link>
                </div>
              </div>

              <div className={Style.heroImageWrap}>
                <img
                  src={resolverUrlMidia(curso.imagemCapa) || capaFallback}
                  alt={curso.titulo}
                  className={Style.heroImage}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = capaFallback;
                  }}
                />
              </div>
            </section>

            {/* 3 BLOCOS DE MÉTRICAS DO CURSO */}
            <section className={Style.courseStats} aria-label="Informações gerais do curso">
              <div className={Style.statBlock}>
                <div className={`${Style.statIcon} ${Style.statIconBlue}`} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div className={Style.statText}>
                  <p className={Style.statValue}>
                    {pluralizar(horas, "hora", "horas")}
                  </p>
                  <p className={Style.statLabel}>Carga horária total estimada</p>
                </div>
              </div>

              <div className={Style.statBlock}>
                <div className={`${Style.statIcon} ${Style.statIconGreen}`} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                </div>
                <div className={Style.statText}>
                  <p className={Style.statValue}>
                    {curso.emitirCertificado !== false ? "Certificação" : "Curso Livre"}
                  </p>
                  <p className={Style.statLabel}>
                    {curso.emitirCertificado !== false
                      ? "Certificado emitido ao concluir as aulas"
                      : "Capacitação contínua sem prova final"}
                  </p>
                </div>
              </div>

              <div className={Style.statBlock}>
                <div className={`${Style.statIcon} ${Style.statIconRed}`} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                </div>
                <div className={Style.statText}>
                  <p className={Style.statValue}>
                    {curso.autor?.nome || "Sem pré-requisitos"}
                  </p>
                  <p className={Style.statLabel}>
                    {curso.autor?.nome
                      ? `Instrutor(a) • ${pluralizar(aulas.length, "aula disponível", "aulas disponíveis")}`
                      : "Nenhum pré-requisito exigido"}
                  </p>
                </div>
              </div>
            </section>

            {/* DUAS COLUNAS: SOBRE O CURSO E MÓDULOS */}
            <section className={Style.courseContent}>
              <article className={Style.infoCard}>
                <div className={Style.cardHeader}>
                  <div className={Style.cardHeaderTitleGroup}>
                    <div className={Style.cardHeaderIcon} aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                      </svg>
                    </div>
                    <h2 className={Style.cardTitle}>Sobre o curso</h2>
                  </div>
                </div>

                <div className={Style.cardScrollBody}>
                  <p className={Style.aboutText}>{descricaoCompleta}</p>

                  <div className={Style.aboutExtras}>
                    <p className={Style.aboutExtrasTitle}>
                      Formatos disponíveis em cada aula
                    </p>
                    <div className={Style.aboutFormatsList}>
                      <span className={Style.formatChip}>Vídeo completo</span>
                      <span className={Style.formatChip}>Apresentação (PDF)</span>
                      <span className={Style.formatChip}>Resumo / Áudio</span>
                      <span className={Style.formatChip}>Documentação</span>
                      <span className={Style.formatChip}>Tutor IA contextual</span>
                      <span className={Style.formatChip}>Quiz de Fixação</span>
                    </div>
                  </div>
                </div>
              </article>

              <article className={Style.infoCard}>
                <div className={Style.cardHeader}>
                  <div className={Style.cardHeaderTitleGroup}>
                    <div className={Style.cardHeaderIcon} aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      </svg>
                    </div>
                    <h2 className={Style.cardTitle}>Módulos</h2>
                  </div>

                  <span className={Style.moduleCounterPill}>
                    {pluralizar(aulas.length, "Módulo", "Módulos")}
                  </span>
                </div>

                <div className={`${Style.cardScrollBody} ${Style.modulesList}`}>
                  {aulas.length === 0 ? (
                    <p className={Style.emptyModules}>
                      Os módulos deste curso estão sendo preparados pela plataforma.
                    </p>
                  ) : (
                    aulas.map((rec, idx) =>
                      validade?.bloqueado || !matriculado ? (
                        <div
                          key={rec.id}
                          className={`${Style.moduleRow} ${Style.moduleRowLocked}`}
                          title={
                            validade?.bloqueado
                              ? validade.resumo
                              : "Matricule-se no curso acima para desbloquear o acesso às aulas"
                          }
                        >
                          <div className={Style.moduleRowLeft}>
                            <span className={Style.moduleNumberBox}>
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className={Style.moduleInfo}>
                              <p className={Style.moduleTitle}>
                                {`Módulo ${idx + 1}: ${rec.titulo}`}
                              </p>
                              <p className={Style.moduleSubtitle}>
                                {descreverRecursosDaAula(rec)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <Link
                          key={rec.id}
                          to={`/course?id=${curso.id}&aula=${rec.id}`}
                          className={Style.moduleRow}
                        >
                          <div className={Style.moduleRowLeft}>
                            <span className={Style.moduleNumberBox}>
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className={Style.moduleInfo}>
                              <p className={Style.moduleTitle}>
                                {`Módulo ${idx + 1}: ${rec.titulo}`}
                              </p>
                              <p className={Style.moduleSubtitle}>
                                {descreverRecursosDaAula(rec)}
                              </p>
                            </div>
                          </div>

                          <svg
                            className={Style.moduleChevron}
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </Link>
                      )
                    )
                  )}
                </div>
              </article>
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Presentation;
