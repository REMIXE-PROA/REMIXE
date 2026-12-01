import { useEffect, useState } from "react";
import Style from "./certificadoModal.module.css";
import {
  emitirOuBuscarCertificado,
  obterUrlQrCodeCertificado,
  obterUrlValidacaoPublica,
  baixarPdfCertificado,
  pluralizar,
} from "../../utils/certificadosApi";

function formatarDataCertificado(valor) {
  if (!valor) return new Date().toLocaleDateString("pt-BR");
  const dt = new Date(valor);
  if (Number.isNaN(dt.getTime())) return new Date().toLocaleDateString("pt-BR");
  return dt.toLocaleDateString("pt-BR");
}

function CertificadoModal({
  curso,
  usuario,
  matriculaId = null,
  certificado = null,
  dataConclusao = null,
  notaFinal = null,
  onFechar,
}) {
  const [certOficial, setCertOficial] = useState(certificado || null);
  const [buscandoOficial, setBuscandoOficial] = useState(() =>
    Boolean(!certificado?.codigoValidacao && (matriculaId || (usuario?.id && curso?.id)))
  );
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [avisoErro, setAvisoErro] = useState("");

  useEffect(() => {
    if (!curso && !certificado) return;
    const onKey = (e) => {
      if (e.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [curso, certificado, onFechar]);

  useEffect(() => {
    if (certificado?.codigoValidacao) {
      return undefined;
    }
    if (!matriculaId && !(usuario?.id && curso?.id)) {
      return undefined;
    }

    let ativo = true;
    emitirOuBuscarCertificado({
      matriculaId,
      alunoId: usuario?.id,
      cursoId: curso?.id,
    })
      .then((dados) => {
        if (ativo && dados) {
          setCertOficial(dados);
        }
      })
      .catch((err) => {
        if (ativo) {
          setAvisoErro(
            err?.message || "Não foi possível registrar no servidor agora; exibindo pré-visualização."
          );
        }
      })
      .finally(() => {
        if (ativo) {
          setBuscandoOficial(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [certificado, matriculaId, usuario?.id, curso?.id]);

  if (!curso && !certOficial) return null;

  const codigoValidacao = certOficial?.codigoValidacao || "";
  const nomeAluno =
    certOficial?.nomeAluno || usuario?.nome || "Colaborador REMIXE";
  const nomeEmpresa =
    certOficial?.nomeEmpresa ||
    curso?.empresa?.nomeFantasia ||
    curso?.empresa?.razaoSocial ||
    usuario?.empresa?.nomeFantasia ||
    "REMIXE Educação Corporativa";
  const tituloCurso = certOficial?.tituloCurso || curso?.titulo || "Curso REMIXE";
  const cargaHoraria = certOficial?.cargaHoraria || curso?.cargaHoraria || 1;
  const totalAulas = certOficial?.totalAulas || curso?.recursos?.length || 1;
  const autorCurso =
    certOficial?.nomeAutor ||
    certOficial?.nomeInstrutor ||
    curso?.autor?.nome ||
    "Especialista REMIXE";
  const notaExibida =
    certOficial?.notaFinal !== undefined && certOficial?.notaFinal !== null
      ? certOficial.notaFinal
      : notaFinal;
  const dataFormatada = formatarDataCertificado(
    certOficial?.dataEmissao || dataConclusao
  );
  const urlValidacao = codigoValidacao
    ? obterUrlValidacaoPublica(codigoValidacao)
    : "";

  const handleBaixarPdf = async () => {
    if (!codigoValidacao) return;
    setBaixandoPdf(true);
    setAvisoErro("");
    try {
      await baixarPdfCertificado(codigoValidacao, tituloCurso);
    } catch (err) {
      setAvisoErro(err?.message || "Erro ao gerar o arquivo PDF.");
    } finally {
      setBaixandoPdf(false);
    }
  };

  const handleCopiarLink = async () => {
    if (!urlValidacao) return;
    try {
      await navigator.clipboard.writeText(urlValidacao);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      setAvisoErro(`Link de validação: ${urlValidacao}`);
    }
  };

  return (
    <div
      className={Style.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className={Style.dialog} role="dialog" aria-modal="true" aria-labelledby="cert-heading">
        <div className={Style.actionsBar}>
          <h2 className={Style.barTitle}>
            Certificado de Conclusão {buscandoOficial ? "• Autenticando..." : ""}
          </h2>
          <div className={Style.barButtons}>
            <button
              type="button"
              className={Style.downloadBtn}
              onClick={handleBaixarPdf}
              disabled={buscandoOficial || baixandoPdf || !codigoValidacao}
            >
              {baixandoPdf ? "Gerando PDF..." : "⬇ Baixar PDF Oficial"}
            </button>
            {codigoValidacao && (
              <button
                type="button"
                className={Style.secondaryActionBtn}
                onClick={handleCopiarLink}
              >
                {linkCopiado ? "✓ Link copiado!" : "🔗 Copiar validação"}
              </button>
            )}
            <button
              type="button"
              className={Style.printBtn}
              onClick={() => window.print()}
            >
              🖨 Imprimir
            </button>
            <button
              type="button"
              className={Style.closeBtn}
              onClick={onFechar}
            >
              Fechar
            </button>
          </div>
        </div>

        <div className={Style.sheetWrap}>
          {avisoErro && <p className={Style.statusNotice}>{avisoErro}</p>}

          <div className={Style.certificateSheet}>
            <div className={Style.brandRow}>
              <span className={Style.brandPill}>REMIXE • {nomeEmpresa}</span>
            </div>

            <h1 id="cert-heading" className={Style.certHeading}>
              CERTIFICADO DE CONCLUSÃO
            </h1>
            <p className={Style.certSub}>Certificamos com distinção que</p>

            <p className={Style.studentName}>{nomeAluno}</p>

            <p className={Style.certBodyText}>
              concluiu integralmente a trilha de capacitação corporativa{" "}
              <span className={Style.courseHighlight}>{tituloCurso}</span>,
              composta por {pluralizar(totalAulas, "aula", "aulas")} e avaliações de fixação
              {notaExibida !== null && notaExibida !== undefined && Number(notaExibida) > 0 ? (
                <>
                  , com aproveitamento final de{" "}
                  <strong>{Math.round(Number(notaExibida))}%</strong>
                </>
              ) : null}
              , com carga horária estimada de{" "}
              <strong>{pluralizar(cargaHoraria, "hora", "horas")}</strong>, de autoria de{" "}
              {autorCurso}.
            </p>

            <div className={Style.bottomVerifyRow}>
              <div>
                <div className={Style.metaGrid}>
                  <div>
                    <p className={Style.metaLabel}>Data de Emissão</p>
                    <p className={Style.metaValue}>{dataFormatada}</p>
                  </div>
                  <div>
                    <p className={Style.metaLabel}>Organização</p>
                    <p className={Style.metaValue}>{nomeEmpresa}</p>
                  </div>
                  <div>
                    <p className={Style.metaLabel}>Código de Autenticação</p>
                    <p className={Style.metaCodeValue}>
                      {buscandoOficial
                        ? "Gerando..."
                        : codigoValidacao || "Modo pré-visualização"}
                    </p>
                  </div>
                </div>

                {urlValidacao && (
                  <p className={Style.verifyLinkLine}>
                    Verifique a autenticidade publicamente em{" "}
                    <a href={urlValidacao} target="_blank" rel="noreferrer">
                      {urlValidacao}
                    </a>
                  </p>
                )}
              </div>

              {codigoValidacao ? (
                <div className={Style.qrPreviewBox}>
                  <img
                    src={obterUrlQrCodeCertificado(codigoValidacao, 180)}
                    alt={`QR Code ${codigoValidacao}`}
                    className={Style.qrPreviewImg}
                  />
                  <p className={Style.qrHint}>Escaneie para validar</p>
                </div>
              ) : (
                <div className={Style.qrPreviewBox}>
                  <p className={Style.qrHint}>
                    {buscandoOficial ? "Gerando QR..." : "QR indisponível offline"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CertificadoModal;
