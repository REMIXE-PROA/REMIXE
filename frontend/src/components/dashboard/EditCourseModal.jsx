import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Style from "./managerDashboard.module.css";
import {
  DEPARTAMENTOS,
  ROTULOS_DEPARTAMENTO,
  montarPayloadAtualizacaoCurso,
} from "./dashboardMetrics";
import { resolverUrlMidia } from "../../utils/apiConfig";

function EditCourseModal({ curso, urlBackend, onFechar, onSalvo }) {
  const [titulo, setTitulo] = useState(() => curso?.titulo || "");
  const [subDescricao, setSubDescricao] = useState(() => curso?.subDescricao || "");
  const [descricao, setDescricao] = useState(() => curso?.descricao || "");
  const [imagemCapa, setImagemCapa] = useState(() => curso?.imagemCapa || "");
  const [opcoesCapa, setOpcoesCapa] = useState([]);
  const [carregandoCapa, setCarregandoCapa] = useState(false);
  const [cargaHoraria, setCargaHoraria] = useState(() => curso?.cargaHoraria || 1);
  const [ativo, setAtivo] = useState(() => curso?.ativo !== false);
  const [visibilidade, setVisibilidade] = useState(() =>
    Array.isArray(curso?.visibilidade) ? [...curso.visibilidade] : []
  );
  const [notaMinimaAprovacao, setNotaMinimaAprovacao] = useState(
    () => curso?.notaMinimaAprovacao ?? 70
  );
  const [tentativasQuiz, setTentativasQuiz] = useState(
    () => curso?.tentativasQuiz ?? 3
  );
  const [criterioConclusao, setCriterioConclusao] = useState(
    () => curso?.criterioConclusao || "TODAS_AULAS"
  );
  const [emitirCertificado, setEmitirCertificado] = useState(
    () => curso?.emitirCertificado !== false
  );
  const [salvarProgressoAutomaticamente, setSalvarProgressoAutomaticamente] = useState(
    () => curso?.salvarProgressoAutomaticamente !== false
  );
  const [permitirContinuarOndeParou] = useState(
    () => curso?.permitirContinuarOndeParou !== false
  );
  const [nomeTurma, setNomeTurma] = useState(() => curso?.nomeTurma || "Turma Atual");
  const [dataInicioTurma, setDataInicioTurma] = useState(
    () => (curso?.dataInicioTurma ? String(curso.dataInicioTurma).slice(0, 10) : "")
  );
  const [dataFimTurma, setDataFimTurma] = useState(
    () => (curso?.dataFimTurma ? String(curso.dataFimTurma).slice(0, 10) : "")
  );
  const [prazoDiasAcesso, setPrazoDiasAcesso] = useState(
    () => (curso?.prazoDiasAcesso === 0 ? 0 : curso?.prazoDiasAcesso ?? 90)
  );

  const [salvando, setSalvando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    if (!curso?.id) return;
    fetch(`${urlBackend}/cursos/${curso.id}/opcoes-capa`)
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => {
        if (Array.isArray(lista) && lista.length > 0) {
          setOpcoesCapa(lista);
          setImagemCapa((atual) => atual || lista[0].url);
        }
      })
      .catch(() => {});
  }, [curso?.id, urlBackend]);

  const handleGerarCapaTematicaModal = async () => {
    if (!curso?.id) return;
    setCarregandoCapa(true);
    try {
      const resp = await fetch(`${urlBackend}/cursos/${curso.id}/gerar-capa-editorial`, {
        method: "POST",
      });
      if (resp.ok) {
        const dados = await resp.json();
        if (dados?.imagemCapa) {
          setImagemCapa(dados.imagemCapa);
          setOpcoesCapa((prev) => [
            { id: `ed_${Date.now()}`, rotulo: "Capa Temática do Curso", url: dados.imagemCapa },
            ...prev.filter((p) => p.id !== "editorial"),
          ]);
        }
      }
    } catch {
      // ignora erro
    } finally {
      setCarregandoCapa(false);
    }
  };

  const handleUploadCapaModal = async (e) => {
    const arq = e.target.files?.[0];
    if (!arq || !curso?.id) return;
    setCarregandoCapa(true);
    try {
      const resp = await fetch(`${urlBackend}/cursos/${curso.id}/upload-capa`, {
        method: "POST",
        headers: { "x-nome-arquivo": encodeURIComponent(arq.name) },
        body: arq,
      });
      if (resp.ok) {
        const dados = await resp.json();
        if (dados?.imagemCapa) {
          setImagemCapa(dados.imagemCapa);
          setOpcoesCapa((prev) => [
            { id: `up_${Date.now()}`, rotulo: arq.name, url: dados.imagemCapa },
            ...prev,
          ]);
        }
      }
    } catch {
      // ignora erro de upload
    } finally {
      setCarregandoCapa(false);
    }
  };

  useEffect(() => {
    if (!curso) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !salvando && !sincronizando) {
        onFechar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [curso, salvando, sincronizando, onFechar]);

  if (!curso) return null;

  const alternarDepartamento = (dept) => {
    setVisibilidade((atual) =>
      atual.includes(dept) ? atual.filter((d) => d !== dept) : [...atual, dept]
    );
  };

  const salvarAlteracoes = async (e) => {
    e.preventDefault();
    setErro("");
    setMensagem("");

    if (!titulo.trim()) {
      setErro("O título do curso é obrigatório.");
      return;
    }

    if (dataInicioTurma && dataFimTurma && dataFimTurma < dataInicioTurma) {
      setErro("A data de encerramento da turma não pode ser anterior ao início.");
      return;
    }

    setSalvando(true);
    try {
      const payload = montarPayloadAtualizacaoCurso(curso, {
        titulo: titulo.trim(),
        subDescricao: subDescricao.trim(),
        descricao: descricao.trim(),
        imagemCapa: imagemCapa || null,
        cargaHoraria: Math.max(1, Number(cargaHoraria) || 1),
        visibilidade,
        salvarProgressoAutomaticamente,
        permitirContinuarOndeParou,
        emitirCertificado,
        notaMinimaAprovacao: Math.min(100, Math.max(0, Number(notaMinimaAprovacao) || 70)),
        tentativasQuiz: Math.max(1, Number(tentativasQuiz) || 3),
        criterioConclusao,
        nomeTurma: nomeTurma.trim() || "Turma Atual",
        dataInicioTurma: dataInicioTurma || null,
        dataFimTurma: dataFimTurma || null,
        prazoDiasAcesso:
          prazoDiasAcesso === "" || prazoDiasAcesso === null
            ? 90
            : Math.max(0, Number(prazoDiasAcesso) || 0),
        atualizarPeriodoTurma: true,
        ativo,
      });

      const resp = await fetch(`${urlBackend}/cursos/${curso.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.erro || `Erro HTTP ${resp.status}`);
      }

      const cursoAtualizado = await resp.json();
      setMensagem("Configurações do curso salvas com sucesso!");
      onSalvo(cursoAtualizado);
      onFechar();
    } catch (err) {
      console.error("Erro ao atualizar curso:", err);
      setErro("Não foi possível salvar as alterações. Verifique se o backend está ativo.");
    } finally {
      setSalvando(false);
    }
  };

  const sincronizarMateriais = async () => {
    setErro("");
    setMensagem("");
    setSincronizando(true);
    try {
      const resp = await fetch(
        `${urlBackend}/cursos/sincronizar-materiais-shorts?cursoId=${curso.id}`,
        { method: "POST" }
      );
      if (!resp.ok) {
        throw new Error(`Erro HTTP ${resp.status}`);
      }
      const res = await resp.json();
      setMensagem(
        `Sincronização concluída! Recursos atualizados: ${res.recursosAtualizados ?? 0}.`
      );
      onSalvo(null, true);
    } catch (err) {
      console.error("Erro ao sincronizar materiais IA:", err);
      setErro("Falha ao sincronizar materiais IA deste curso.");
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <div
      className={Style.modalBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !salvando && !sincronizando) {
          onFechar();
        }
      }}
    >
      <div className={Style.modalDialog} role="dialog" aria-modal="true" aria-labelledby="modal-curso-titulo">
        <div className={Style.modalHeader}>
          <div>
            <h2 id="modal-curso-titulo" className={Style.modalTitle}>
              Configurar Curso #{curso.id}
            </h2>
            <p className={Style.modalSubtitle}>
              Edite informações, visibilidade por setor e regras de aprovação
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Link
              to={`/Informacoes?cursoId=${curso.id}&passo=2`}
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                backgroundColor: "var(--rx-accent-soft)",
                border: "1px solid var(--rx-accent-border)",
                color: "var(--rx-accent-text)",
                fontSize: "0.82rem",
                fontWeight: "700",
                textDecoration: "none",
              }}
            >
              ✏️ Editar Módulos no Wizard
            </Link>
            <button
              type="button"
              className={Style.modalCloseBtn}
              onClick={onFechar}
              disabled={salvando || sincronizando}
              aria-label="Fechar modal"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={salvarAlteracoes} className={Style.modalBody}>
          {erro && <div className={Style.feedbackError}>{erro}</div>}
          {mensagem && <div className={Style.feedbackSuccess}>{mensagem}</div>}

          <div className={Style.formField}>
            <label htmlFor="edit-titulo" className={Style.formLabel}>
              Título do Curso *
            </label>
            <input
              id="edit-titulo"
              className={Style.formInput}
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
            />
          </div>

          <div className={Style.formField}>
            <label htmlFor="edit-subdesc" className={Style.formLabel}>
              Sub-descrição / Resumo curto
            </label>
            <input
              id="edit-subdesc"
              className={Style.formInput}
              type="text"
              value={subDescricao}
              onChange={(e) => setSubDescricao(e.target.value)}
            />
          </div>

          <div className={Style.formField}>
            <label className={Style.formLabel}>
              Capa do Curso (Frames reais do vídeo ou imagem personalizada)
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {opcoesCapa.length > 0 && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                    gap: "8px",
                  }}
                >
                  {opcoesCapa.map((op) => {
                    const ativa = imagemCapa === op.url;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => setImagemCapa(op.url)}
                        style={{
                          padding: "5px",
                          borderRadius: "10px",
                          border: ativa ? "2px solid var(--rx-accent)" : "1px solid var(--rx-border-strong)",
                          background: ativa ? "var(--rx-accent-soft)" : "transparent",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <img
                          src={resolverUrlMidia(op.url)}
                          alt={op.rotulo}
                          style={{
                            width: "100%",
                            aspectRatio: "16/9",
                            objectFit: "cover",
                            borderRadius: "6px",
                            display: "block",
                          }}
                        />
                        <span style={{ fontSize: "11px", fontWeight: 700, display: "block", marginTop: "4px" }}>
                          {ativa ? "✓ " : ""}
                          {op.rotulo}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleGerarCapaTematicaModal}
                  disabled={carregandoCapa}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--rx-accent)",
                    background: "var(--rx-accent-soft)",
                    color: "var(--rx-accent-text)",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {carregandoCapa ? "Gerando..." : "✨ Gerar Capa Temática do Curso"}
                </button>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--rx-accent)",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <span>📁 Enviar Imagem de Capa Própria</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCapaModal}
                    disabled={carregandoCapa}
                    hidden
                  />
                </label>
              </div>
            </div>
          </div>

          <div className={Style.formField}>
            <label htmlFor="edit-desc" className={Style.formLabel}>
              Descrição Completa do Curso
            </label>
            <textarea
              id="edit-desc"
              className={Style.formTextarea}
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>

          <div className={Style.formRow3}>
            <div className={Style.formField}>
              <label htmlFor="edit-status" className={Style.formLabel}>
                Status
              </label>
              <select
                id="edit-status"
                className={Style.formSelect}
                value={ativo ? "true" : "false"}
                onChange={(e) => setAtivo(e.target.value === "true")}
              >
                <option value="true">Publicado (Ativo)</option>
                <option value="false">Pausado (Rascunho)</option>
              </select>
            </div>

            <div className={Style.formField}>
              <label htmlFor="edit-carga" className={Style.formLabel}>
                Carga Horária (h)
              </label>
              <input
                id="edit-carga"
                className={Style.formInput}
                type="number"
                min={1}
                value={cargaHoraria}
                onChange={(e) => setCargaHoraria(e.target.value)}
              />
            </div>

            <div className={Style.formField}>
              <label htmlFor="edit-criterio" className={Style.formLabel}>
                Critério de Conclusão
              </label>
              <select
                id="edit-criterio"
                className={Style.formSelect}
                value={criterioConclusao}
                onChange={(e) => setCriterioConclusao(e.target.value)}
              >
                <option value="TODAS_AULAS">Completar todas as aulas</option>
                <option value="AVALIACOES">Aprovação nas avaliações</option>
              </select>
            </div>
          </div>

          <div className={Style.formRow2}>
            <div className={Style.formField}>
              <label htmlFor="edit-nota" className={Style.formLabel}>
                Nota mínima de aprovação (%)
              </label>
              <input
                id="edit-nota"
                className={Style.formInput}
                type="number"
                min={0}
                max={100}
                value={notaMinimaAprovacao}
                onChange={(e) => setNotaMinimaAprovacao(e.target.value)}
              />
            </div>

            <div className={Style.formField}>
              <label htmlFor="edit-tentativas" className={Style.formLabel}>
                Tentativas no Quiz antes da trava
              </label>
              <input
                id="edit-tentativas"
                className={Style.formInput}
                type="number"
                min={1}
                max={20}
                value={tentativasQuiz}
                onChange={(e) => setTentativasQuiz(e.target.value)}
              />
            </div>
          </div>

          <div className={Style.formField}>
            <span className={Style.formLabel}>Visibilidade por Departamento</span>
            <div className={Style.deptCheckGrid}>
              {DEPARTAMENTOS.map((dept) => {
                const marcado = visibilidade.includes(dept);
                return (
                  <label
                    key={dept}
                    className={`${Style.checkPill} ${marcado ? Style.checkPillSelected : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => alternarDepartamento(dept)}
                    />
                    <span>{ROTULOS_DEPARTAMENTO[dept] || dept}</span>
                  </label>
                );
              })}
            </div>
            <p className={Style.fieldHint}>
              Deixe todos desmarcados para liberar o curso para toda a empresa.
            </p>
          </div>

          <div className={Style.formRow2}>
            <div className={Style.formField}>
              <label htmlFor="edit-turma" className={Style.formLabel}>
                Identificação da Turma
              </label>
              <input
                id="edit-turma"
                className={Style.formInput}
                type="text"
                placeholder="Ex: Turma 2026.2"
                value={nomeTurma}
                onChange={(e) => setNomeTurma(e.target.value)}
              />
            </div>

            <div className={Style.formField}>
              <label htmlFor="edit-prazo-dias" className={Style.formLabel}>
                Validade após matrícula (dias)
              </label>
              <input
                id="edit-prazo-dias"
                className={Style.formInput}
                type="number"
                min={0}
                max={365}
                value={prazoDiasAcesso}
                onChange={(e) => setPrazoDiasAcesso(e.target.value)}
              />
              <p className={Style.fieldHint}>
                Evita matrículas abertas por tempo indefinido (0 = somente pelas datas da turma).
              </p>
            </div>
          </div>

          <div className={Style.formRow2}>
            <div className={Style.formField}>
              <label htmlFor="edit-inicio-turma" className={Style.formLabel}>
                Abertura da Turma (opcional)
              </label>
              <input
                id="edit-inicio-turma"
                className={Style.formInput}
                type="date"
                value={dataInicioTurma}
                onChange={(e) => setDataInicioTurma(e.target.value)}
              />
            </div>

            <div className={Style.formField}>
              <label htmlFor="edit-fim-turma" className={Style.formLabel}>
                Encerramento da Turma (opcional)
              </label>
              <input
                id="edit-fim-turma"
                className={Style.formInput}
                type="date"
                value={dataFimTurma}
                onChange={(e) => setDataFimTurma(e.target.value)}
              />
            </div>
          </div>

          <div className={Style.formField}>
            <span className={Style.formLabel}>Comportamento & Certificação</span>
            <div className={Style.deptCheckGrid}>
              <label className={`${Style.checkPill} ${emitirCertificado ? Style.checkPillSelected : ""}`}>
                <input
                  type="checkbox"
                  checked={emitirCertificado}
                  onChange={(e) => setEmitirCertificado(e.target.checked)}
                />
                <span>Emitir certificado ao concluir</span>
              </label>
              <label className={`${Style.checkPill} ${salvarProgressoAutomaticamente ? Style.checkPillSelected : ""}`}>
                <input
                  type="checkbox"
                  checked={salvarProgressoAutomaticamente}
                  onChange={(e) => setSalvarProgressoAutomaticamente(e.target.checked)}
                />
                <span>Salvar progresso automático</span>
              </label>
            </div>
          </div>

          <div className={Style.syncBox}>
            <div>
              <strong style={{ fontSize: "0.84rem", color: "var(--rx-text-primary)" }}>
                Materiais Multimodais IA
              </strong>
              <p className={Style.fieldHint}>
                Garante que todas as aulas tenham Vídeo, Slides, Áudio e PDF gerados.
              </p>
            </div>
            <button
              type="button"
              className={Style.syncBtn}
              onClick={sincronizarMateriais}
              disabled={sincronizando || salvando}
            >
              {sincronizando ? "Sincronizando..." : "⚡ Sincronizar Materiais"}
            </button>
          </div>

          <div className={Style.modalFooter} style={{ margin: "4px -24px -20px" }}>
            <button
              type="button"
              className={Style.btnSecondary}
              onClick={onFechar}
              disabled={salvando || sincronizando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={Style.btnPrimary}
              disabled={salvando || sincronizando}
            >
              {salvando ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditCourseModal;
