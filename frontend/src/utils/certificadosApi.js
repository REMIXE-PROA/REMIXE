import { URL_BACKEND, URL_FRONTEND } from "./apiConfig";

export function flexionar(quantidade, singular, plural) {
  const qtd = Math.max(0, Number(quantidade) || 0);
  return qtd > 1 ? plural : singular;
}

export function pluralizar(quantidade, singular, plural) {
  const qtd = Math.max(0, Number(quantidade) || 0);
  return `${qtd} ${flexionar(qtd, singular, plural)}`;
}

export function obterOriginAtual() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return URL_FRONTEND;
}

export function obterUrlValidacaoPublica(codigo) {
  if (!codigo) return `${obterOriginAtual()}/validar-certificado`;
  return `${obterOriginAtual()}/validar-certificado/${encodeURIComponent(
    String(codigo).trim().toUpperCase()
  )}`;
}

export function obterUrlQrCodeCertificado(codigo, tamanho = 200) {
  if (!codigo) return "";
  const cod = encodeURIComponent(String(codigo).trim().toUpperCase());
  const base = encodeURIComponent(obterOriginAtual());
  return `${URL_BACKEND}/certificados/${cod}/qrcode?baseUrl=${base}&tamanho=${tamanho}`;
}

export function obterUrlPdfCertificado(codigo) {
  if (!codigo) return "";
  const cod = encodeURIComponent(String(codigo).trim().toUpperCase());
  const base = encodeURIComponent(obterOriginAtual());
  return `${URL_BACKEND}/certificados/${cod}/pdf?baseUrl=${base}`;
}

export async function emitirOuBuscarCertificado({ matriculaId, alunoId, cursoId }) {
  if (matriculaId) {
    const res = await fetch(`${URL_BACKEND}/certificados/matricula/${matriculaId}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.erro || "Não foi possível obter o certificado oficial.");
    }
    return data;
  }

  if (alunoId && cursoId) {
    const res = await fetch(`${URL_BACKEND}/certificados/emitir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alunoId, cursoId }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.erro || "Não foi possível emitir o certificado oficial.");
    }
    return data;
  }

  throw new Error("Matrícula ou identificação do aluno/curso não informada.");
}

export async function listarCertificadosAluno(alunoId) {
  if (!alunoId) return [];
  const res = await fetch(`${URL_BACKEND}/certificados/aluno/${alunoId}`);
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

export async function validarCertificadoPorCodigo(codigo) {
  const codigoLimpo = String(codigo || "").trim().toUpperCase();
  if (!codigoLimpo) {
    return { valido: false, statusValidacao: "NAO_ENCONTRADO", codigoValidacao: "" };
  }
  const res = await fetch(
    `${URL_BACKEND}/certificados/validar/${encodeURIComponent(codigoLimpo)}`
  );
  const data = await res.json().catch(() => null);
  if (data && typeof data === "object") {
    return data;
  }
  return {
    valido: false,
    statusValidacao: "NAO_ENCONTRADO",
    codigoValidacao: codigoLimpo,
  };
}

export async function baixarPdfCertificado(codigo, tituloCurso = "") {
  if (!codigo) {
    throw new Error("Código do certificado indisponível para download.");
  }
  const res = await fetch(obterUrlPdfCertificado(codigo));
  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.erro || "Não foi possível gerar o PDF oficial.");
  }
  const blob = await res.blob();
  const slugCurso = String(tituloCurso || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const nomeArquivo = slugCurso
    ? `Certificado-REMIXE-${slugCurso}-${codigo}.pdf`
    : `Certificado-REMIXE-${codigo}.pdf`;

  const urlObjeto = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = urlObjeto;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(urlObjeto), 1500);
}
