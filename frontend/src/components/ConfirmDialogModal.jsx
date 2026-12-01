import { useEffect } from "react";

function ConfirmDialogModal({
  aberto,
  titulo = "Confirmar ação",
  descricao = "",
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  perigo = false,
  processando = false,
  onConfirmar,
  onCancelar,
}) {
  useEffect(() => {
    if (!aberto) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !processando) {
        onCancelar?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aberto, processando, onCancelar]);

  if (!aberto) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!processando) onCancelar?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(10, 25, 47, 0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "440px",
          backgroundColor: "var(--rx-bg-surface)",
          color: "var(--rx-text-primary)",
          border: "1px solid var(--rx-border-subtle)",
          borderRadius: "20px",
          padding: "24px",
          boxShadow: "0 24px 48px rgba(10, 25, 47, 0.28)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            aria-hidden="true"
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.05rem",
              backgroundColor: perigo ? "var(--rx-red-soft)" : "var(--rx-accent-soft)",
              color: perigo ? "var(--rx-red-text)" : "var(--rx-accent-text)",
              border: `1px solid ${perigo ? "var(--rx-red-border)" : "var(--rx-accent-border)"}`,
              flexShrink: 0,
            }}
          >
            {perigo ? "⚠" : "?"}
          </span>
          <h3
            id="confirm-modal-title"
            style={{
              margin: 0,
              fontSize: "1.12rem",
              fontWeight: 800,
              color: "var(--rx-text-primary)",
            }}
          >
            {titulo}
          </h3>
        </div>

        {descricao && (
          <p
            style={{
              margin: 0,
              fontSize: "0.92rem",
              lineHeight: 1.55,
              color: "var(--rx-text-secondary)",
            }}
          >
            {descricao}
          </p>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            marginTop: "6px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={onCancelar}
            disabled={processando}
            style={{
              padding: "9px 16px",
              borderRadius: "10px",
              border: "1px solid var(--rx-border-strong)",
              backgroundColor: "var(--rx-bg-subtle)",
              color: "var(--rx-text-secondary)",
              fontFamily: "inherit",
              fontSize: "0.88rem",
              fontWeight: 700,
              cursor: processando ? "not-allowed" : "pointer",
            }}
          >
            {textoCancelar}
          </button>

          <button
            type="button"
            onClick={onConfirmar}
            disabled={processando}
            style={{
              padding: "9px 18px",
              borderRadius: "10px",
              border: "none",
              backgroundColor: perigo ? "#DC2626" : "var(--rx-primary)",
              color: "#FFFFFF",
              fontFamily: "inherit",
              fontSize: "0.88rem",
              fontWeight: 700,
              cursor: processando ? "not-allowed" : "pointer",
              opacity: processando ? 0.75 : 1,
            }}
          >
            {processando ? "Processando..." : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialogModal;
