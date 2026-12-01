import { URL_BACKEND } from "./apiConfig";

export const CATEGORIAS_REPORTE = [
  {
    valor: "QUESTAO_CONFUSA",
    rotulo: "Questão confusa / gabarito",
    icone: "❓",
    desc: "Enunciado ambíguo, alternativas confusas ou resposta incorreta",
  },
  {
    valor: "PDF_QUEBRADO",
    rotulo: "PDF ou slide quebrado",
    icone: "📄",
    desc: "Documento não abre, página em branco ou formatação cortada",
  },
  {
    valor: "VIDEO_AUDIO",
    rotulo: "Problema no vídeo ou áudio",
    icone: "🎬",
    desc: "Mídia não reproduz, sem som, corte errado ou dessincronia",
  },
  {
    valor: "CONTEUDO_DESATUALIZADO",
    rotulo: "Conteúdo incorreto / desatualizado",
    icone: "📝",
    desc: "Informação desatualizada, texto incompleto ou erro conceitual",
  },
  {
    valor: "OUTRO",
    rotulo: "Outro problema",
    icone: "⚑",
    desc: "Outro problema técnico ou pedagógico nesta aula",
  },
];

export const MAPA_CATEGORIAS = Object.fromEntries(
  CATEGORIAS_REPORTE.map((c) => [c.valor, c])
);

export const STATUS_REPORTE_META = {
  ABERTO: { rotulo: "Aberto", classe: "statusAberto" },
  EM_ANALISE: { rotulo: "Em análise", classe: "statusAnalise" },
  RESOLVIDO: { rotulo: "Resolvido", classe: "statusResolvido" },
  DESCARTADO: { rotulo: "Descartado", classe: "statusDescartado" },
};

export const ROTULOS_ABA_ORIGEM = {
  original: "Vídeo",
  organizacao: "Apresentação",
  revisao: "Resumo",
  documentacao: "Documentação",
  tutor: "Tutor IA",
  fixacao: "Quiz / Fixação",
};

export const ROTULOS_NOTAS_ESTRELAS = {
  1: "Muito fraca",
  2: "Regular",
  3: "Boa",
  4: "Muito boa",
  5: "Excelente",
};

export function sugerirCategoriaPorAba(abaAtiva, recursoAtual) {
  if (abaAtiva === "fixacao") return "QUESTAO_CONFUSA";
  if (abaAtiva === "original") return "VIDEO_AUDIO";
  if (abaAtiva === "organizacao" || abaAtiva === "documentacao") {
    return "PDF_QUEBRADO";
  }
  if (abaAtiva === "revisao") {
    return recursoAtual?.urlPdfResumo ? "PDF_QUEBRADO" : "VIDEO_AUDIO";
  }
  return "CONTEUDO_DESATUALIZADO";
}

export function formatarDataHoraCurta(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function tratarRespostaJson(resposta, mensagemPadrao) {
  const texto = await resposta.text();
  let dados = null;
  if (texto) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = null;
    }
  }
  if (!resposta.ok) {
    throw new Error(dados?.erro || dados?.message || mensagemPadrao);
  }
  return dados;
}

export async function carregarFeedbacksAlunoCurso(cursoId, alunoId) {
  const res = await fetch(`${URL_BACKEND}/feedbacks/curso/${cursoId}/aluno/${alunoId}`);
  return tratarRespostaJson(res, "Não foi possível carregar suas avaliações desta aula.");
}

export async function enviarAvaliacaoAula(payload) {
  const res = await fetch(`${URL_BACKEND}/feedbacks/avaliacoes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return tratarRespostaJson(res, "Não foi possível salvar sua avaliação.");
}

export async function enviarReporteErroAula(payload) {
  const res = await fetch(`${URL_BACKEND}/feedbacks/reportes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return tratarRespostaJson(res, "Não foi possível enviar o reporte de erro.");
}

export async function carregarPainelFeedbacksGestor(usuarioId, empresaId = null) {
  const params = new URLSearchParams({ usuarioId: String(usuarioId) });
  if (empresaId) {
    params.set("empresaId", String(empresaId));
  }
  const res = await fetch(`${URL_BACKEND}/feedbacks/gestor?${params.toString()}`);
  return tratarRespostaJson(res, "Não foi possível carregar os feedbacks e reportes.");
}

export async function atualizarStatusReporteGestor(reporteId, payload) {
  const res = await fetch(`${URL_BACKEND}/feedbacks/reportes/${reporteId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return tratarRespostaJson(res, "Não foi possível atualizar o status do reporte.");
}
