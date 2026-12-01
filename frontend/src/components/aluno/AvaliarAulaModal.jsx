import { useEffect, useState } from "react";
import Style from "./feedbackAula.module.css";
import {
  ROTULOS_NOTAS_ESTRELAS,
  enviarAvaliacaoAula,
} from "../../utils/feedbacksApi";

function AvaliarAulaModal({
  aberto,
  cursoId,
  cursoTitulo,
  recursoAtual,
  indiceAula,
  usuarioId,
  avaliacaoSalva,
  onFechar,
  onAvaliacaoSalva,
}) {
  const [nota, setNota] = useState(() => avaliacaoSalva?.nota || 0);
  const [notaHover, setNotaHover] = useState(0);
  const [comentario, setComentario] = useState(() => avaliacaoSalva?.comentario || "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberto) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !salvando) {
        onFechar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aberto, salvando, onFechar]);

  if (!aberto || !recursoAtual) return null;

  const notaVisual = notaHover || nota;
  const jaAvaliada = Boolean(avaliacaoSalva?.nota);

  const handleSalvar = async (e) => {
    e.preventDefault();
    setErro("");

    if (!usuarioId) {
      setErro("Faça login com seu usuário para avaliar esta aula.");
      return;
    }

    if (nota < 1 || nota > 5) {
      setErro("Selecione de 1 a 5 estrelas antes de enviar.");
      return;
    }

    setSalvando(true);
    try {
      const salva = await enviarAvaliacaoAula({
        cursoId,
        recursoId: recursoAtual.id,
        alunoId: usuarioId,
        nota,
        comentario: comentario.trim(),
      });
      onAvaliacaoSalva?.(salva);
      onFechar();
    } catch (err) {
      setErro(err.message || "Não foi possível salvar sua avaliação.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className={Style.modalBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !salvando) {
          onFechar();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-avaliacao"
    >
      <div className={Style.modalDialog}>
        <div className={Style.modalHeader}>
          <div>
            <h3 id="titulo-modal-avaliacao" className={Style.modalTitle}>
              ⭐ Avaliar esta aula
            </h3>
            <p className={Style.modalSubtitle}>
              Sua opinião ajuda o gestor e o autor a aprimorar os treinamentos.
            </p>
          </div>
          <button
            type="button"
            className={Style.closeBtn}
            onClick={onFechar}
            disabled={salvando}
            aria-label="Fechar modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSalvar} style={{ display: "contents" }}>
          <div className={Style.modalBody}>
            <div className={Style.contextPill}>
              <strong>{cursoTitulo || "Curso"}</strong> •{" "}
              {indiceAula >= 0 ? `Aula ${indiceAula + 1}: ` : ""}
              {recursoAtual.titulo}
              {jaAvaliada && (
                <span className={Style.ratedBadge} style={{ marginLeft: "8px" }}>
                  ✓ Nota atual: {avaliacaoSalva.nota}/5
                </span>
              )}
            </div>

            {!usuarioId ? (
              <p className={Style.loginNotice}>
                Faça login como colaborador para enviar sua nota e comentário desta aula.
              </p>
            ) : (
              <>
                <div>
                  <p
                    style={{
                      margin: "0 0 8px",
                      fontSize: "0.84rem",
                      fontWeight: "700",
                      color: "var(--rx-text-secondary)",
                    }}
                  >
                    Qual nota você dá para esta aula?
                  </p>
                  <div className={Style.starsRow} role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
                    {[1, 2, 3, 4, 5].map((estrela) => {
                      const ativa = estrela <= notaVisual;
                      return (
                        <button
                          key={estrela}
                          type="button"
                          role="radio"
                          aria-checked={nota === estrela}
                          aria-label={`${estrela} ${estrela === 1 ? "estrela" : "estrelas"} - ${ROTULOS_NOTAS_ESTRELAS[estrela]}`}
                          className={`${Style.starBtn} ${ativa ? Style.starBtnActive : ""}`}
                          onMouseEnter={() => setNotaHover(estrela)}
                          onMouseLeave={() => setNotaHover(0)}
                          onClick={() => {
                            setNota(estrela);
                            setErro("");
                          }}
                        >
                          ★
                        </button>
                      );
                    })}
                    <span className={Style.starLabel}>
                      {notaVisual > 0
                        ? `${notaVisual}/5 • ${ROTULOS_NOTAS_ESTRELAS[notaVisual]}`
                        : "Selecione de 1 a 5 estrelas"}
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="comentario-avaliacao-aula"
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontSize: "0.84rem",
                      fontWeight: "700",
                      color: "var(--rx-text-secondary)",
                    }}
                  >
                    Comentário (opcional)
                  </label>
                  <textarea
                    id="comentario-avaliacao-aula"
                    className={Style.commentTextarea}
                    value={comentario}
                    onChange={(e) => setComentario(e.target.value)}
                    placeholder="Conte o que funcionou bem na didática ou o que pode melhorar..."
                    rows={4}
                  />
                </div>
              </>
            )}

            {erro && <div className={Style.msgErr}>{erro}</div>}
          </div>

          <div className={Style.modalFooter}>
            <button
              type="button"
              className={Style.cancelBtn}
              onClick={onFechar}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={Style.submitBtn}
              disabled={salvando || !usuarioId || nota < 1}
            >
              {salvando
                ? "Salvando..."
                : jaAvaliada
                ? "Atualizar avaliação"
                : "Enviar avaliação"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AvaliarAulaModal;
