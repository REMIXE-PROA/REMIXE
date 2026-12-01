import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import Style from "../components/css/biblioteca.module.css";
import {
  lerUsuarioLogado,
  normalizarNivelAcesso,
  obterAulasVisiveis,
} from "../utils/progressoCurso";
import {
  criarRegexBusca,
  textoContemBusca,
  dividirTextoComDestaque,
} from "../utils/textoAulaParser";
import { DEPARTAMENTOS, ROTULOS_DEPARTAMENTO } from "../utils/usuarioUtils";
import { pluralizar } from "../utils/certificadosApi";
import { URL_BACKEND, resolverUrlMidia } from "../utils/apiConfig";

function montarUrlMidia(caminho) {
  return resolverUrlMidia(caminho);
}

function extrairTrechoContextual(texto, regexBusca) {
  const limpo = String(texto || "").replace(/\s+/g, " ").trim();
  if (!limpo) return "";
  if (!regexBusca) {
    return limpo.length > 210 ? `${limpo.slice(0, 210)}...` : limpo;
  }

  const semGlobal = new RegExp(regexBusca.source, regexBusca.flags.replace(/g/g, ""));
  const match = semGlobal.exec(limpo);
  if (!match) {
    return limpo.length > 210 ? `${limpo.slice(0, 210)}...` : limpo;
  }

  const inicio = Math.max(0, match.index - 65);
  const fim = Math.min(limpo.length, match.index + match[0].length + 135);
  const prefixo = inicio > 0 ? "..." : "";
  const sufixo = fim < limpo.length ? "..." : "";
  return `${prefixo}${limpo.slice(inicio, fim)}${sufixo}`;
}

function TextoDestacado({ texto, regexBusca }) {
  const segmentos = dividirTextoComDestaque(texto, regexBusca);
  return (
    <>
      {segmentos.map((seg, i) =>
        seg.destaque ? (
          <mark key={i} className={Style.highlightMark}>
            {seg.texto}
          </mark>
        ) : (
          <span key={i}>{seg.texto}</span>
        )
      )}
    </>
  );
}

function Biblioteca() {
  const [usuario] = useState(lerUsuarioLogado);
  const nivelUsuario = normalizarNivelAcesso(usuario);
  const ehGestao =
    nivelUsuario === "GESTOR" || nivelUsuario === "ADMIN" || nivelUsuario === "SUPER_ADMIN";

  const [cursos, setCursos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [busca, setBusca] = useState("");
  const [filtroFormato, setFiltroFormato] = useState("todos");
  const [filtroCursoId, setFiltroCursoId] = useState("TODOS");
  const [filtroSetor, setFiltroSetor] = useState("TODOS");
  const [expandidos, setExpandidos] = useState(() => ({}));
  const [pdfPreview, setPdfPreview] = useState(null);

  const temFiltroAtivo =
    busca.trim() !== "" ||
    filtroFormato !== "todos" ||
    filtroCursoId !== "TODOS" ||
    filtroSetor !== "TODOS";

  const limparFiltros = () => {
    setBusca("");
    setFiltroFormato("todos");
    setFiltroCursoId("TODOS");
    setFiltroSetor("TODOS");
  };

  useEffect(() => {
    if (!pdfPreview) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setPdfPreview(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pdfPreview]);

  useEffect(() => {
    let cancelado = false;

    const carregar = async () => {
      if (!usuario?.id) {
        if (!cancelado) setCarregando(false);
        return;
      }

      try {
        const empresaId = usuario?.empresa?.id;
        const endpoint = empresaId
          ? `${URL_BACKEND}/cursos/empresa/${empresaId}?apenasAtivos=true`
          : `${URL_BACKEND}/cursos?apenasAtivos=true`;

        const res = await fetch(endpoint);
        if (!res.ok) throw new Error("Não foi possível carregar os materiais.");
        const dados = await res.json();
        const raw = Array.isArray(dados) ? dados : [];
        let lista = raw.filter((c) => c?.ativo !== false);

        if (!ehGestao && usuario?.departamento) {
          lista = lista.filter((c) => {
            const vis = Array.isArray(c?.visibilidade) ? c.visibilidade : [];
            return vis.length === 0 || vis.includes(usuario.departamento);
          });
        }

        if (!cancelado) {
          setCursos(lista);
          setCarregando(false);
        }
      } catch (err) {
        console.error("Erro na biblioteca:", err);
        if (!cancelado) {
          setErro("Não foi possível carregar os materiais da biblioteca.");
          setCarregando(false);
        }
      }
    };

    carregar();
    return () => {
      cancelado = true;
    };
  }, [usuario, ehGestao]);

  const itensBiblioteca = useMemo(() => {
    const lista = [];
    for (const curso of cursos) {
      const aulas = obterAulasVisiveis(curso);
      for (const aula of aulas) {
        const temPdf = Boolean(
          aula.urlSlides || aula.urlPdfResumo || aula.urlPdfTranscricao
        );
        const temAudio = Boolean(aula.urlAudioResumo);
        const temVideo = Boolean(
          aula.urlVideoOriginal ||
            (aula.tipo === "VIDEO" && aula.urlArquivo)
        );
        const temTexto = Boolean(
          aula.resumoAula || aula.topicosSlides || aula.conteudoTexto || aula.transcricaoCompleta
        );

        let modoPreferido = "revisao";
        if (temTexto && (aula.resumoAula || aula.topicosSlides)) {
          modoPreferido = aula.urlSlides || aula.topicosSlides ? "organizacao" : "revisao";
        } else if (aula.conteudoTexto) {
          modoPreferido = "documentacao";
        } else if (temVideo) {
          modoPreferido = "original";
        }

        lista.push({
          chave: `${curso.id}-${aula.id}`,
          cursoId: curso.id,
          cursoTitulo: curso.titulo,
          cursoVisibilidade: Array.isArray(curso.visibilidade) ? curso.visibilidade : [],
          recurso: aula,
          temPdf,
          temAudio,
          temVideo,
          temTexto,
          modoPreferido,
        });
      }
    }
    return lista;
  }, [cursos]);

  const regexBusca = useMemo(() => criarRegexBusca(busca), [busca]);

  const itensFiltrados = useMemo(() => {
    return itensBiblioteca
      .map((item) => {
        if (filtroFormato === "pdfs" && !item.temPdf) return null;
        if (filtroFormato === "textos" && !item.temTexto) return null;
        if (filtroFormato === "audios" && !item.temAudio) return null;
        if (filtroFormato === "videos" && !item.temVideo) return null;

        if (filtroCursoId !== "TODOS" && String(item.cursoId) !== filtroCursoId) {
          return null;
        }

        if (filtroSetor !== "TODOS") {
          const vis = item.cursoVisibilidade;
          if (filtroSetor === "GLOBAL") {
            if (vis.length > 0) return null;
          } else if (vis.length > 0 && !vis.includes(filtroSetor)) {
            return null;
          }
        }

        const r = item.recurso;
        const fontesTexto = [
          { rotulo: "Resumo", valor: r.resumoAula },
          { rotulo: "Apresentação & Tópicos", valor: r.topicosSlides },
          { rotulo: "Documentação", valor: r.conteudoTexto },
          { rotulo: "Transcrição", valor: r.transcricaoCompleta },
        ].filter((f) => Boolean(f.valor && String(f.valor).trim()));

        if (regexBusca) {
          const bateMeta =
            textoContemBusca(r.titulo, regexBusca) ||
            textoContemBusca(r.nomeModulo, regexBusca) ||
            textoContemBusca(item.cursoTitulo, regexBusca);

          const fonteEncontrada = fontesTexto.find((f) =>
            textoContemBusca(f.valor, regexBusca)
          );

          if (!bateMeta && !fonteEncontrada) {
            return null;
          }

          const fonteExibir = fonteEncontrada || fontesTexto[0] || null;
          return {
            ...item,
            fonteExibir,
            fontesTexto,
            trecho: fonteExibir
              ? extrairTrechoContextual(fonteExibir.valor, regexBusca)
              : "",
          };
        }

        const primeiraFonte = fontesTexto[0] || null;
        return {
          ...item,
          fonteExibir: primeiraFonte,
          fontesTexto,
          trecho: primeiraFonte
            ? extrairTrechoContextual(primeiraFonte.valor, null)
            : "",
        };
      })
      .filter(Boolean);
  }, [itensBiblioteca, filtroFormato, filtroCursoId, filtroSetor, regexBusca]);

  const kpis = useMemo(() => {
    const totalAulas = itensBiblioteca.length;
    const totalPdfs = itensBiblioteca.filter((i) => i.temPdf).length;
    const totalAudios = itensBiblioteca.filter((i) => i.temAudio).length;
    const totalCursos = cursos.length;
    return { totalAulas, totalPdfs, totalAudios, totalCursos };
  }, [itensBiblioteca, cursos.length]);

  const alternarExpandido = (chave) => {
    setExpandidos((prev) => ({ ...prev, [chave]: !prev[chave] }));
  };

  return (
    <div className={Style.pageWrapper}>
      <Header />

      <main className={Style.mainContainer}>
        <section className={Style.heroCard}>
          <div className={Style.heroTopRow}>
            <div className={Style.heroInfo}>
              <span className={Style.heroBadge}>Biblioteca de Conhecimento</span>
              <h1 className={Style.heroTitle}>Pesquisa unificada nos conteúdos da empresa</h1>
              <p className={Style.heroSubtitle}>
                Encontre termos dentro de resumos, slides, documentações e transcrições, ou baixe apostilas em PDF e ouça os áudios-resumo rapidamente.
              </p>
            </div>
          </div>

          <div className={Style.heroSearchBar}>
            <div className={Style.searchInputWrap}>
              <svg
                className={Style.searchIcon}
                width="17"
                height="17"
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
                type="search"
                className={Style.searchInputLarge}
                placeholder="Pesquisar tema, conceito, palavra-chave, aula ou curso..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                style={{ paddingRight: busca ? "38px" : undefined }}
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca("")}
                  aria-label="Limpar busca"
                  style={{
                    position: "absolute",
                    right: "12px",
                    background: "none",
                    border: "none",
                    color: "var(--rx-text-muted)",
                    cursor: "pointer",
                    fontSize: "0.95rem",
                    fontWeight: 700,
                    padding: "4px",
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <select
              className={Style.selectInput}
              aria-label="Filtrar por curso"
              value={filtroCursoId}
              onChange={(e) => setFiltroCursoId(e.target.value)}
            >
              <option value="TODOS">Todos os cursos</option>
              {cursos.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.titulo}
                </option>
              ))}
            </select>

            <select
              className={Style.selectInput}
              aria-label="Filtrar por setor"
              value={filtroSetor}
              onChange={(e) => setFiltroSetor(e.target.value)}
            >
              <option value="TODOS">Todos os setores</option>
              <option value="GLOBAL">Conteúdos Gerais</option>
              {DEPARTAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {ROTULOS_DEPARTAMENTO[d] || d}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className={Style.statsGrid} aria-label="Acervo disponível">
          <div className={Style.statCard}>
            <span className={Style.statLabel}>Aulas indexadas</span>
            <strong className={Style.statValue}>{kpis.totalAulas}</strong>
            <span className={Style.statHelper}>Em {pluralizar(kpis.totalCursos, "curso", "cursos")}</span>
          </div>

          <div className={Style.statCard}>
            <span className={Style.statLabel}>Apostilas & Slides PDF</span>
            <strong className={Style.statValue}>{kpis.totalPdfs}</strong>
            <span className={Style.statHelper}>Prontos para leitura e download</span>
          </div>

          <div className={Style.statCard}>
            <span className={Style.statLabel}>Áudios-resumo</span>
            <strong className={Style.statValue}>{kpis.totalAudios}</strong>
            <span className={Style.statHelper}>Reprodução rápida na biblioteca</span>
          </div>

          <div className={Style.statCard}>
            <span className={Style.statLabel}>Resultados visíveis</span>
            <strong className={Style.statValue}>{itensFiltrados.length}</strong>
            <span className={Style.statHelper}>
              {busca.trim() ? `Para "${busca.trim()}"` : "Acervo acessível ao seu setor"}
            </span>
          </div>
        </section>

        <section className={Style.formatBar}>
          <div className={Style.chipsRow}>
            {[
              { id: "todos", rotulo: "Todos os materiais" },
              { id: "pdfs", rotulo: "PDFs & Slides" },
              { id: "textos", rotulo: "Resumos & Textos" },
              { id: "audios", rotulo: "Áudios" },
              { id: "videos", rotulo: "Vídeos" },
            ].map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                className={`${Style.chip} ${filtroFormato === fmt.id ? Style.chipActive : ""}`}
                onClick={() => setFiltroFormato(fmt.id)}
              >
                {fmt.rotulo}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {temFiltroAtivo && (
              <button
                type="button"
                onClick={limparFiltros}
                className={Style.linkBtn}
                style={{ cursor: "pointer" }}
              >
                Limpar filtros
              </button>
            )}
            <span className={Style.resultCount}>
              {pluralizar(itensFiltrados.length, "material encontrado", "materiais encontrados")}
            </span>
          </div>
        </section>

        {erro && (
          <div className={Style.emptyState}>
            <h3 className={Style.emptyTitle}>Erro ao carregar biblioteca</h3>
            <span>{erro}</span>
          </div>
        )}

        {carregando ? (
          <div className={Style.emptyState}>
            <h3 className={Style.emptyTitle}>Indexando acervo dos cursos...</h3>
            <span>Buscando PDFs, áudios, resumos e transcrições disponíveis.</span>
          </div>
        ) : itensFiltrados.length === 0 ? (
          <div className={Style.emptyState}>
            <h3 className={Style.emptyTitle}>Nenhum material corresponde aos filtros</h3>
            <span>
              Experimente buscar por outra palavra-chave ou selecionar &ldquo;Todos os materiais&rdquo;.
            </span>
            {temFiltroAtivo && (
              <button
                type="button"
                onClick={limparFiltros}
                className={Style.primaryJumpBtn}
                style={{ marginTop: "12px", border: "none", cursor: "pointer" }}
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <section className={Style.materialsGrid}>
            {itensFiltrados.map((item) => {
              const r = item.recurso;
              const aberto = Boolean(expandidos[item.chave]);

              return (
                <article key={item.chave} className={Style.materialCard}>
                  <div className={Style.cardTopMeta}>
                    <span className={Style.cursoPill}>
                      <TextoDestacado texto={item.cursoTitulo} regexBusca={regexBusca} />
                    </span>
                    {r.nomeModulo && (
                      <span className={Style.moduloText}>
                        <TextoDestacado texto={r.nomeModulo} regexBusca={regexBusca} />
                      </span>
                    )}
                  </div>

                  <h2 className={Style.cardTitle}>
                    <TextoDestacado texto={r.titulo || "Aula"} regexBusca={regexBusca} />
                  </h2>

                  <div className={Style.formatBadges}>
                    {r.urlSlides && <span className={Style.formatBadgePdf}>Slides PDF</span>}
                    {r.urlPdfResumo && <span className={Style.formatBadgePdf}>Resumo PDF</span>}
                    {r.urlPdfTranscricao && (
                      <span className={Style.formatBadgePdf}>Transcrição PDF</span>
                    )}
                    {item.temTexto && (
                      <span className={Style.formatBadgeTexto}>Material textual</span>
                    )}
                    {item.temAudio && (
                      <span className={Style.formatBadgeAudio}>Áudio-resumo</span>
                    )}
                    {item.temVideo && <span className={Style.formatBadgeVideo}>Vídeo</span>}
                  </div>

                  {item.trecho && (
                    <div className={Style.excerptBox}>
                      {item.fonteExibir && (
                        <span className={Style.excerptSourceTag}>
                          Trecho de {item.fonteExibir.rotulo}
                        </span>
                      )}
                      <div>
                        <TextoDestacado texto={item.trecho} regexBusca={regexBusca} />
                      </div>
                    </div>
                  )}

                  {r.urlAudioResumo && (
                    <audio
                      controls
                      preload="none"
                      className={Style.audioPlayer}
                      src={montarUrlMidia(r.urlAudioResumo)}
                    >
                      Seu navegador não suporta reprodução de áudio.
                    </audio>
                  )}

                  {aberto && item.fontesTexto.length > 0 && (
                    <div className={Style.expandedContent}>
                      {item.fontesTexto.map((f, idx) => (
                        <div key={f.rotulo} style={{ marginTop: idx > 0 ? "12px" : 0 }}>
                          <strong>{f.rotulo}:</strong>
                          <div>
                            <TextoDestacado texto={f.valor} regexBusca={regexBusca} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className={Style.actionsRow}>
                    <div className={Style.downloadLinks}>
                      {r.urlPdfResumo && (
                        <>
                          <button
                            type="button"
                            className={Style.linkBtn}
                            onClick={() =>
                              setPdfPreview({
                                titulo: `${r.titulo || "Aula"} — Resumo PDF`,
                                url: montarUrlMidia(r.urlPdfResumo),
                              })
                            }
                          >
                            Visualizar Resumo PDF
                          </button>
                          <a
                            href={montarUrlMidia(r.urlPdfResumo)}
                            target="_blank"
                            rel="noreferrer"
                            className={Style.linkBtn}
                          >
                            Baixar Resumo PDF
                          </a>
                        </>
                      )}
                      {r.urlSlides && (
                        <>
                          <button
                            type="button"
                            className={Style.linkBtn}
                            onClick={() =>
                              setPdfPreview({
                                titulo: `${r.titulo || "Aula"} — Slides PDF`,
                                url: montarUrlMidia(r.urlSlides),
                              })
                            }
                          >
                            Visualizar Slides
                          </button>
                          <a
                            href={montarUrlMidia(r.urlSlides)}
                            target="_blank"
                            rel="noreferrer"
                            className={Style.linkBtn}
                          >
                            Baixar Slides
                          </a>
                        </>
                      )}
                      {r.urlPdfTranscricao && (
                        <>
                          <button
                            type="button"
                            className={Style.linkBtn}
                            onClick={() =>
                              setPdfPreview({
                                titulo: `${r.titulo || "Aula"} — Transcrição PDF`,
                                url: montarUrlMidia(r.urlPdfTranscricao),
                              })
                            }
                          >
                            Visualizar Transcrição
                          </button>
                          <a
                            href={montarUrlMidia(r.urlPdfTranscricao)}
                            target="_blank"
                            rel="noreferrer"
                            className={Style.linkBtn}
                          >
                            Transcrição PDF
                          </a>
                        </>
                      )}
                      {item.fontesTexto.length > 0 && (
                        <button
                          type="button"
                          className={Style.linkBtn}
                          onClick={() => alternarExpandido(item.chave)}
                        >
                          {aberto ? "Ocultar texto" : "Ler na biblioteca"}
                        </button>
                      )}
                    </div>

                    <Link
                      to={`/course?id=${item.cursoId}&aula=${r.id}&modo=${item.modoPreferido}&origem=biblioteca`}
                      className={Style.primaryJumpBtn}
                    >
                      Abrir aula →
                    </Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {pdfPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pdfPreview.titulo}
          onClick={() => setPdfPreview(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(10, 25, 47, 0.72)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "960px",
              height: "85vh",
              backgroundColor: "var(--rx-bg-surface)",
              border: "1px solid var(--rx-border-subtle)",
              borderRadius: "20px",
              boxShadow: "0 24px 48px rgba(10, 25, 47, 0.35)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "14px 20px",
                borderBottom: "1px solid var(--rx-border-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <strong style={{ fontSize: "0.98rem", color: "var(--rx-text-primary)" }}>
                {pdfPreview.titulo}
              </strong>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <a
                  href={pdfPreview.url}
                  target="_blank"
                  rel="noreferrer"
                  className={Style.linkBtn}
                >
                  Abrir em nova aba ↗
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreview(null)}
                  aria-label="Fechar visualização de PDF"
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--rx-border-strong)",
                    backgroundColor: "var(--rx-bg-subtle)",
                    color: "var(--rx-text-primary)",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✕ Fechar
                </button>
              </div>
            </div>
            <iframe
              src={pdfPreview.url}
              title={pdfPreview.titulo}
              style={{ width: "100%", flex: 1, border: "none", backgroundColor: "#FFFFFF" }}
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default Biblioteca;
