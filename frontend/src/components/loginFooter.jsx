import { useState } from "react";
import Style from "../components/css/loginFooter.module.css";

const CONTEUDO_MODAL = {
  privacidade: {
    titulo: "Privacidade de Dados LGPD/GDPR — REMIXE",
    texto:
      "Todos os dados corporativos e de aprendizagem são isolados por organização (Multi-Tenant), com senhas protegidas por PBKDF2-HMAC-SHA256 e tratamento estritamente voltado à capacitação e certificação dos colaboradores, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).",
  },
  termos: {
    titulo: "Termos de Serviço Corporativo B2B — REMIXE",
    texto:
      "Os materiais enviados (vídeos, PDFs e apresentações) e as trilhas geradas pelo motor de IA pertencem exclusivamente à empresa contratante. O acesso às aulas completas e emissão de certificados auditáveis por QR Code são restritos aos colaboradores aprovados pelo administrador da organização.",
  },
  status: {
    titulo: "Status da Infraestrutura REMIXE Cloud & IA",
    texto:
      "• API Core & Banco de Dados Corporativo: Operacional (100%)\n• Motor Multimodal de IA (Transcrição, Resumos, Slides & Quiz): Operacional\n• Serviço de Certificação Digital & Validação QR Code: Operacional",
  },
};

function FooterLogin() {
  const [abaModal, setAbaModal] = useState(null);
  const info = abaModal ? CONTEUDO_MODAL[abaModal] : null;

  const btnStyle = {
    background: "none",
    border: "none",
    padding: 0,
    color: "inherit",
    font: "inherit",
    cursor: "pointer",
    textDecoration: "none",
  };

  return (
    <>
      <footer className={Style.rodapeInferior}>
        <div className={Style.rodapeConteudo}>
          <span>REMIXE Technologies Inc.</span>
          <span>© 2026 Plataforma de Aprendizagem Técnica Corporativa</span>
        </div>
        <div className={Style.rodapeLinks}>
          <button type="button" style={btnStyle} onClick={() => setAbaModal("privacidade")}>
            Privacidade de Dados LGPD/GDPR
          </button>
          <button type="button" style={btnStyle} onClick={() => setAbaModal("termos")}>
            Termos de Serviço Corporativo
          </button>
          <button type="button" style={btnStyle} onClick={() => setAbaModal("status")}>
            Status da Infraestrutura
          </button>
        </div>
      </footer>

      {info && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setAbaModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--rx-bg-surface)",
              borderRadius: "16px",
              maxWidth: "540px",
              width: "100%",
              padding: "26px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.25)",
              color: "var(--rx-text-primary)",
            }}
          >
            <h3 style={{ margin: "0 0 12px", fontSize: "1.15rem", color: "var(--rx-primary-text)" }}>
              {info.titulo}
            </h3>
            <p
              style={{
                fontSize: "0.92rem",
                lineHeight: 1.6,
                color: "var(--rx-text-secondary)",
                margin: "0 0 18px",
                whiteSpace: "pre-line",
              }}
            >
              {info.texto}
            </p>
            <button
              type="button"
              onClick={() => setAbaModal(null)}
              style={{
                padding: "9px 18px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "var(--rx-primary)",
                color: "#FFFFFF",
                fontWeight: "700",
                cursor: "pointer",
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default FooterLogin;
