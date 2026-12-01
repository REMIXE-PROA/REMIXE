import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import Style from "../components/css/validarCertificado.module.css";
import {
  validarCertificadoPorCodigo,
  obterUrlQrCodeCertificado,
  obterUrlValidacaoPublica,
  baixarPdfCertificado,
  pluralizar,
} from "../utils/certificadosApi";

function formatarData(valor) {
  if (!valor) return "-";
  const dt = new Date(valor);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("pt-BR");
}

function ValidarCertificadoConteudo({ codigoUrl }) {
  const navigate = useNavigate();

  const [codigoInput, setCodigoInput] = useState(codigoUrl);
  const [resultado, setResultado] = useState(null);
  const [buscando, setBuscando] = useState(() => Boolean(codigoUrl));
  const [erroBusca, setErroBusca] = useState("");
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);

  useEffect(() => {
    if (!codigoUrl) return undefined;
    let ativo = true;

    validarCertificadoPorCodigo(codigoUrl)
      .then((dados) => {
        if (ativo) {
          setResultado(dados);
          setErroBusca("");
        }
      })
      .catch(() => {
        if (ativo) {
          setErroBusca("Não foi possível consultar o servidor de certificados no momento.");
        }
      })
      .finally(() => {
        if (ativo) {
          setBuscando(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [codigoUrl]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const limpo = codigoInput.trim().toUpperCase();
    if (!limpo) {
      setErroBusca("Digite o código impresso no certificado (ex.: RMX-XXXX-XXXX-XXXX).");
      return;
    }
    if (limpo !== codigoUrl) {
      navigate(`/validar-certificado/${encodeURIComponent(limpo)}`);
      return;
    }
    setBuscando(true);
    setErroBusca("");
    setLinkCopiado(false);
    try {
      const dados = await validarCertificadoPorCodigo(limpo);
      setResultado(dados);
    } catch {
      setErroBusca("Não foi possível consultar o servidor de certificados no momento.");
    } finally {
      setBuscando(false);
    }
  };

  const handleBaixarPdf = async () => {
    if (!resultado?.codigoValidacao) return;
    setBaixandoPdf(true);
    setErroBusca("");
    try {
      await baixarPdfCertificado(resultado.codigoValidacao, resultado.tituloCurso);
    } catch (err) {
      setErroBusca(err?.message || "Erro ao baixar o PDF oficial.");
    } finally {
      setBaixandoPdf(false);
    }
  };

  const handleCopiarLink = async () => {
    if (!resultado?.codigoValidacao) return;
    const url = obterUrlValidacaoPublica(resultado.codigoValidacao);
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      setErroBusca(`Copie o endereço: ${url}`);
    }
  };

  return (
    <div className={Style.pageWrap}>
      <Header />

      <main className={Style.mainContainer}>
        <section className={Style.heroSearchCard}>
          <span className={Style.badgePill}>Verificação Pública REMIXE</span>
          <h1 className={Style.pageTitle}>Validar Autenticidade de Certificado</h1>
          <p className={Style.pageSub}>
            Confira se um certificado emitido pela plataforma é autêntico informando o código de
            autenticação impresso no documento ou escaneando o QR Code.
          </p>

          <form className={Style.searchForm} onSubmit={handleSubmit}>
            <input
              type="text"
              className={Style.codeInput}
              placeholder="Ex.: RMX-A7K2-9M4P-X3Q8"
              value={codigoInput}
              onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
              aria-label="Código de autenticação do certificado"
            />
            <button type="submit" className={Style.verifyBtn} disabled={buscando}>
              {buscando ? "Verificando..." : "Verificar Código"}
            </button>
          </form>

          {erroBusca && <p className={Style.errorText}>{erroBusca}</p>}
        </section>

        {buscando && (
          <section className={Style.resultCard}>
            <p style={{ margin: 0, textAlign: "center", color: "var(--rx-text-muted)", fontWeight: 600 }}>
              Consultando registro oficial no banco de dados...
            </p>
          </section>
        )}

        {!buscando && resultado && (
          <section className={Style.resultCard}>
            {resultado.statusValidacao === "VALIDO" && (
              <>
                <div className={Style.statusBannerValid}>
                  <div>
                    <h2 className={Style.statusTitleValid}>
                      ✓ Certificado Autêntico e Válido
                    </h2>
                    <p className={Style.statusSubValid}>
                      Documento confirmado oficialmente nos registros da plataforma REMIXE.
                    </p>
                  </div>
                  <span className={Style.codeBadge}>{resultado.codigoValidacao}</span>
                </div>

                <div className={Style.detailsLayout}>
                  <div>
                    <h3 className={Style.holderName}>{resultado.nomeAluno}</h3>
                    <p className={Style.courseName}>Curso: {resultado.tituloCurso}</p>

                    <div className={Style.metaGrid}>
                      <div className={Style.metaItem}>
                        <p className={Style.metaLabel}>Organização Emissora</p>
                        <p className={Style.metaValue}>{resultado.nomeEmpresa}</p>
                      </div>
                      <div className={Style.metaItem}>
                        <p className={Style.metaLabel}>Data de Emissão</p>
                        <p className={Style.metaValue}>{formatarData(resultado.dataEmissao)}</p>
                      </div>
                      <div className={Style.metaItem}>
                        <p className={Style.metaLabel}>Carga Horária</p>
                        <p className={Style.metaValue}>
                          {pluralizar(resultado.cargaHoraria || 1, "hora", "horas")} (
                          {pluralizar(resultado.totalAulas || 1, "aula", "aulas")})
                        </p>
                      </div>
                      <div className={Style.metaItem}>
                        <p className={Style.metaLabel}>Autor do Curso</p>
                        <p className={Style.metaValue}>
                          {resultado.nomeAutor || resultado.nomeInstrutor || "Especialista REMIXE"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className={Style.qrBox}>
                    <img
                      src={obterUrlQrCodeCertificado(resultado.codigoValidacao, 180)}
                      alt={`QR Code de validação ${resultado.codigoValidacao}`}
                      className={Style.qrImg}
                    />
                    <p className={Style.qrCaption}>QR Code oficial de auditoria</p>
                  </div>
                </div>

                {(() => {
                  const totalAulas = resultado.totalAulas || 1;
                  const totalTentativas = Number(resultado.totalTentativasQuiz || 0);
                  const totalAcertos = Number(resultado.totalAcertosQuiz || 0);
                  const possuiNotaQuiz =
                    totalTentativas > 0 &&
                    resultado.notaFinal !== null &&
                    resultado.notaFinal !== undefined;
                  const notaArredondada = possuiNotaQuiz
                    ? Math.round(Number(resultado.notaFinal))
                    : null;
                  const exigeMedia =
                    String(resultado.criterioConclusao || "").toUpperCase() === "AVALIACOES";
                  const notaMinima =
                    resultado.notaMinimaAprovacao !== null &&
                    resultado.notaMinimaAprovacao !== undefined
                      ? Number(resultado.notaMinimaAprovacao)
                      : 70;
                  const percentualBarra = possuiNotaQuiz
                    ? Math.min(100, Math.max(0, notaArredondada))
                    : 100;

                  return (
                    <section className={Style.performanceSection}>
                      <div className={Style.performanceHeader}>
                        <h4 className={Style.performanceTitle}>
                          Desempenho &amp; Aproveitamento no Curso
                        </h4>
                        <span className={Style.performanceBadge}>
                          {exigeMedia
                            ? `Critério: Média mínima de ${notaMinima}%`
                            : "Critério: Conclusão integral das aulas"}
                        </span>
                      </div>

                      <div className={Style.performanceGrid}>
                        <div className={Style.performanceStat}>
                          <p className={Style.metaLabel}>Conclusão do Conteúdo</p>
                          <p className={Style.performanceValue}>100%</p>
                          <p className={Style.performanceSub}>
                            {pluralizar(
                              totalAulas,
                              "aula concluída",
                              "aulas concluídas"
                            )}
                          </p>
                        </div>

                        <div className={Style.performanceStat}>
                          <p className={Style.metaLabel}>Aproveitamento nos Quizzes</p>
                          <p className={Style.performanceValue}>
                            {possuiNotaQuiz ? `${notaArredondada}%` : "Aprovado"}
                          </p>
                          <p className={Style.performanceSub}>
                            {possuiNotaQuiz
                              ? `${pluralizar(
                                  totalAcertos,
                                  "acerto",
                                  "acertos"
                                )} em ${pluralizar(
                                  totalTentativas,
                                  "tentativa",
                                  "tentativas"
                                )}`
                              : "Concluído integralmente sem registros históricos de nota"}
                          </p>
                        </div>

                        <div className={Style.performanceStat}>
                          <p className={Style.metaLabel}>Requisito de Aprovação</p>
                          <p className={Style.performanceValue}>
                            {exigeMedia ? `${notaMinima}% mín.` : "Integral"}
                          </p>
                          <p className={Style.performanceSub}>
                            {exigeMedia
                              ? `Atingido com ${notaArredondada ?? 100}% de aproveitamento`
                              : "Todas as aulas obrigatórias finalizadas"}
                          </p>
                        </div>
                      </div>

                      <div className={Style.performanceTrack}>
                        <div
                          className={Style.performanceFill}
                          style={{ width: `${percentualBarra}%` }}
                        />
                      </div>
                    </section>
                  );
                })()}

                <div className={Style.actionsRow}>
                  <button
                    type="button"
                    className={Style.pdfBtn}
                    onClick={handleBaixarPdf}
                    disabled={baixandoPdf}
                  >
                    {baixandoPdf ? "Gerando PDF..." : "⬇ Baixar PDF Oficial"}
                  </button>
                  <button type="button" className={Style.copyBtn} onClick={handleCopiarLink}>
                    {linkCopiado ? "✓ Link copiado!" : "🔗 Copiar link desta validação"}
                  </button>
                </div>
              </>
            )}

            {resultado.statusValidacao === "REVOGADO" && (
              <>
                <div className={Style.statusBannerRevoked}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                      ⚠ Certificado Revogado ({resultado.codigoValidacao})
                    </h2>
                    <p style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>
                      {resultado.motivoRevogacao ||
                        "Este certificado foi invalidado pela organização emissora."}
                    </p>
                  </div>
                </div>
                <p style={{ margin: 0, color: "var(--rx-text-muted)", fontSize: "0.92rem" }}>
                  Emitido originalmente para <strong>{resultado.nomeAluno}</strong> no curso{" "}
                  <strong>{resultado.tituloCurso}</strong> em{" "}
                  {formatarData(resultado.dataEmissao)}.
                </p>
              </>
            )}

            {resultado.statusValidacao === "NAO_ENCONTRADO" && (
              <div className={Style.statusBannerNotFound}>
                <h2 style={{ margin: "0 0 6px", fontSize: "1.1rem", fontWeight: 800 }}>
                  Nenhum certificado encontrado para &ldquo;{resultado.codigoValidacao}&rdquo;
                </h2>
                <p style={{ margin: 0, fontSize: "0.92rem" }}>
                  Verifique se todos os caracteres e hifens do código (ex.:{" "}
                  <code>RMX-XXXX-XXXX-XXXX</code>) foram digitados corretamente.
                </p>
              </div>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

function ValidarCertificado() {
  const { codigo } = useParams();
  const codigoNormalizado = codigo ? String(codigo).trim().toUpperCase() : "";
  return (
    <ValidarCertificadoConteudo
      key={codigoNormalizado || "busca-livre"}
      codigoUrl={codigoNormalizado}
    />
  );
}

export default ValidarCertificado;
