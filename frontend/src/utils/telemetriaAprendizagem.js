import { URL_BACKEND } from "./apiConfig";

export const MODALIDADES_APRENDIZAGEM = [
    {
        id: "VIDEO",
        rotulo: "Vídeo",
        rotuloCurto: "Vídeo",
        icone: "video",
        aba: "original",
        estiloCognitivo: "Visual-Dinâmico",
        cor: "#047857",
        fundo: "#ECFDF5",
        borda: "#A7F3D0",
        dicaEstudo: "Você absorve melhor demonstrações em movimento, ritmo visual e exemplos práticos em tela.",
    },
    {
        id: "APRESENTACAO",
        rotulo: "Apresentação (Slides)",
        rotuloCurto: "Apresentação",
        icone: "slides",
        aba: "organizacao",
        estiloCognitivo: "Visual-Estruturado",
        cor: "#1D4ED8",
        fundo: "#EFF6FF",
        borda: "#BFDBFE",
        dicaEstudo: "Você fixa conceitos rapidamente com quadros visuais, tópicos hierárquicos e sínteses em slides.",
    },
    {
        id: "RESUMO_PDF",
        rotulo: "Resumo em PDF",
        rotuloCurto: "Resumo PDF",
        icone: "pdf",
        aba: "revisao",
        estiloCognitivo: "Leitor Sintético",
        cor: "#7C3AED",
        fundo: "#F5F3FF",
        borda: "#DDD6FE",
        dicaEstudo: "Seu melhor rendimento vem de playbooks diretos ao ponto, checklists executivos e leitura objetiva.",
    },
    {
        id: "AUDIO",
        rotulo: "Áudio Narrado",
        rotuloCurto: "Áudio",
        icone: "audio",
        aba: "revisao",
        estiloCognitivo: "Auditivo",
        cor: "#B45309",
        fundo: "#FFFBEB",
        borda: "#FDE68A",
        dicaEstudo: "Você retém com facilidade explicações faladas, podcasts curtos e revisão auditiva contínua.",
    },
    {
        id: "DOCUMENTACAO",
        rotulo: "Documentação Técnica",
        rotuloCurto: "Documentação",
        icone: "doc",
        aba: "documentacao",
        estiloCognitivo: "Leitor Analítico",
        cor: "#0F766E",
        fundo: "#F0FDFA",
        borda: "#99F6E4",
        dicaEstudo: "Você prefere profundidade técnica, especificações completas, glossário e consulta detalhada.",
    },
    {
        id: "TUTOR_IA",
        rotulo: "Tutor IA",
        rotuloCurto: "Tutor IA",
        icone: "tutor",
        aba: "tutor",
        estiloCognitivo: "Aprendiz Interativo",
        cor: "#BE185D",
        fundo: "#FDF2F8",
        borda: "#FBCFE8",
        dicaEstudo: "Você consolida o aprendizado perguntando, testando hipóteses e pedindo exemplos sob medida à IA.",
    },
];

export const MAPA_MODALIDADES = MODALIDADES_APRENDIZAGEM.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
}, {});

export function obterMetaModalidade(formatoId) {
    if (!formatoId || formatoId === "EM_DESCOBERTA") {
        return {
            id: "EM_DESCOBERTA",
            rotulo: "Em descoberta",
            rotuloCurto: "Em descoberta",
            icone: "sparkles",
            aba: "original",
            estiloCognitivo: "Multimodal em calibração",
            cor: "#475569",
            fundo: "#F8FAFC",
            borda: "#E2E8F0",
            dicaEstudo: "Explore vídeos, slides, PDFs executivos, áudio e Tutor IA para a plataforma identificar seu formato ideal.",
        };
    }
    return MAPA_MODALIDADES[formatoId] || MAPA_MODALIDADES.VIDEO;
}

export function formatarTempoEngajamento(totalSegundos) {
    const seg = Math.max(0, Math.round(Number(totalSegundos) || 0));
    if (seg < 60) return `${seg}s`;
    const min = Math.floor(seg / 60);
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    const restoMin = min % 60;
    return restoMin > 0 ? `${h}h ${restoMin}min` : `${h}h`;
}

export function sincronizarPerfilNoLocalStorage(perfil) {
    if (!perfil || typeof window === "undefined") return;
    try {
        const bruto = localStorage.getItem("usuarioLogado");
        if (!bruto) return;
        const parsed = JSON.parse(bruto);
        if (parsed && typeof parsed === "object") {
            parsed.perfilAprendizagem = perfil;
            localStorage.setItem("usuarioLogado", JSON.stringify(parsed));
        }
    } catch {
        // ignora falha de storage
    }
}

export async function buscarPerfilAprendizagemUsuario(usuarioId) {
    if (!usuarioId) return null;
    try {
        const resp = await fetch(`${URL_BACKEND}/usuarios/${usuarioId}/perfil-aprendizagem`);
        if (!resp.ok) return null;
        const perfil = await resp.json();
        sincronizarPerfilNoLocalStorage(perfil);
        return perfil;
    } catch {
        return null;
    }
}

export async function enviarTelemetriaFormatoUsuario(
    usuarioId,
    { formato, segundos = 0, interacoes = 0 } = {}
) {
    if (!usuarioId || !formato) return null;
    try {
        const resp = await fetch(`${URL_BACKEND}/usuarios/${usuarioId}/telemetria-formato`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                formato,
                segundos: Math.max(0, Math.round(Number(segundos) || 0)),
                interacoes: Math.max(0, Math.round(Number(interacoes) || 0)),
            }),
        });
        if (!resp.ok) return null;
        const perfilAtualizado = await resp.json();
        sincronizarPerfilNoLocalStorage(perfilAtualizado);
        return perfilAtualizado;
    } catch {
        return null;
    }
}
