import { useEffect, useState } from "react";
import Style from "./feedbackAula.module.css";
import {
  CATEGORIAS_REPORTE,
  MAPA_CATEGORIAS,
  ROTULOS_ABA_ORIGEM,
  STATUS_REPORTE_META,
  enviarReporteErroAula,
  formatarDataHoraCurta,
  sugerirCategoriaPorAba,
} from "../../utils/feedbacksApi";

function ReportarErroModal({
  aberto,
  cursoId,
  cursoTitulo,
  recursoAtual,
  indiceAula,
  abaOrigem,
  enunciadoQuestao = "",
  reportesDaAula = [],
  usuarioId,
  onFechar,
  onEnviado,
}) {
  const [categoria, setCategoria] = useState(() =>
    sugerirCategoriaPorAba(abaOrigem, recursoAtual)
  );
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberto) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !enviando) {
        onFechar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aberto, enviando, onFechar]);

  if (!aberto || !recursoAtual) return null;

  const nomeAba = ROTULOS_ABA_ORIGEM[abaOrigem] || abaOrigem || "Aula";

  const handleEnviar = async (e) => {
    e.preventDefault();
    setErro("");

    if (!usuarioId) {
      setErro("Faça login com seu usuário para enviar o reporte ao gestor.");
      return;
    }

    if (!descricao.trim()) {
      setErro("Descreva o problema encontrado para ajudar o gestor a corrigir.");
      return;
    }

    setEnviando(true);
    try {
      const criado = await enviarReporteErroAula({
        cursoId,
        recursoId: recursoAtual.id,
        alunoId: usuarioId,
        categoria,
        abaOrigem: abaOrigem || "original",
        enunciadoQuestao: enunciadoQuestao || null,
        descricao: descricao.trim(),
      });
      onEnviado?.(criado);
      onFechar();
    } catch (err) {
      setErro(err.message || "Erro ao registrar reporte.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      className={Style.modalBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !enviando) {
          onFechar();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-reporte"
    >
      <div className={Style.modalDialog}>
        <div className={Style.modalHeader}>
          <div>
            <h3 id="titulo-modal-reporte" className={Style.modalTitle}>
              ⚑ Reportar erro no material ou questão
            </h3>
            <p className={Style.modalSubtitle}>
              Seu aviso vai direto para o painel do gestor da organização.
            </p>
          </div>
          <button
            type="button"
            className={Style.closeBtn}
            onClick={onFechar}
            disabled={enviando}
            aria-label="Fechar modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleEnviar} style={{ display: "contents" }}>
          <div className={Style.modalBody}>
            <div className={Style.contextPill}>
              <strong>{cursoTitulo || "Curso"}</strong> •{" "}
              {indiceAula >= 0 ? `Aula ${indiceAula + 1}: ` : ""}
              {recursoAtual.titulo} • Aba: <strong>{nomeAba}</strong>
            </div>

            {enunciadoQuestao && (
              <div className={Style.questionQuote}>
                <strong>Questão sinalizada automaticamente:</strong>
                <div style={{ marginTop: "4px" }}>{enunciadoQuestao}</div>
              </div>
            )}

            <div>
              <p
                style={{
                  margin: "0 0 8px",
                  fontSize: "0.84rem",
                  fontWeight: "700",
                  color: "var(--rx-text-secondary)",
                }}
              >
                Qual tipo de problema você encontrou?
              </p>
              <div className={Style.categoryGrid}>
                {CATEGORIAS_REPORTE.map((item) => {
                  const ativo = categoria === item.valor;
                  return (
                    <button
                      key={item.valor}
                      type="button"
                      className={`${Style.catBtn} ${ativo ? Style.catBtnActive : ""}`}
                      onClick={() => setCategoria(item.valor)}
                    >
                      <span className={Style.catBtnTop}>
                        {item.icone} {item.rotulo}
                      </span>
                      <span className={Style.catBtnDesc}>{item.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="descricao-reporte-erro"
                style={{
                  display: "block",
                  marginBottom: "6px",
                  fontSize: "0.84rem",
                  fontWeight: "700",
                  color: "var(--rx-text-secondary)",
                }}
              >
                Detalhe o ocorrido
              </label>
              <textarea
                id="descricao-reporte-erro"
                className={Style.commentTextarea}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: O PDF de apresentação não carrega na tela, ou na questão 1 a alternativa B também está correta..."
                rows={4}
              />
            </div>

            {erro && <div className={Style.msgErr}>{erro}</div>}

            {reportesDaAula.length > 0 && (
              <div className={Style.myReportsWrap}>
                <p className={Style.myReportsHeading}>
                  Seus reportes já enviados nesta aula ({reportesDaAula.length})
                </p>
                {reportesDaAula.map((rep) => {
                  const cat = MAPA_CATEGORIAS[rep.categoria] || {
                    icone: "⚑",
                    rotulo: rep.categoria,
                  };
                  const st = STATUS_REPORTE_META[rep.status] || {
                    rotulo: rep.status,
                    classe: "statusAberto",
                  };
                  return (
                    <div key={rep.id} className={Style.myReportItem}>
                      <div className={Style.myReportTop}>
                        <span className={Style.catTag}>
                          {cat.icone} {cat.rotulo}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span className={Style.dateText}>
                            {formatarDataHoraCurta(rep.criadoEm)}
                          </span>
                          <span className={`${Style.statusPill} ${Style[st.classe]}`}>
                            {st.rotulo}
                          </span>
                        </div>
                      </div>
                      <p className={Style.myReportDesc}>{rep.descricao}</p>
                      {rep.observacaoGestor && (
                        <p className={Style.managerReply}>
                          <strong>Retorno do gestor:</strong> {rep.observacaoGestor}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={Style.modalFooter}>
            <button
              type="button"
              className={Style.cancelBtn}
              onClick={onFechar}
              disabled={enviando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={Style.dangerSubmitBtn}
              disabled={enviando || !usuarioId}
            >
              {enviando ? "Enviando..." : "Enviar para o gestor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReportarErroModal;
