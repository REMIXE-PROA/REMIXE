import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";
import { extractText } from "unpdf";
import Officeparser from "officeparser";
import pdfmake from "pdfmake";
import Roboto from "pdfmake/fonts/Roboto.js";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

pdfmake.addFonts(Roboto);
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy(() => true);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paleta Executiva 60/30/10 REMIXE
const CORES_PDF = {
    azulNoturno: "#0A192F",
    azulEscuroCard: "#0F172A",
    azulCorporativo: "#1E3A8A",
    azulDigital: "#2563EB",
    azulSuaveFundo: "#EFF6FF",
    azulSuaveBorda: "#BFDBFE",
    violetaEletrico: "#7C3AED",
    roxoClaro: "#A78BFA",
    roxoProfundo: "#4C1D95",
    fundoRoxoSuave: "#F5F3FF",
    bordaRoxoSuave: "#DDD6FE",
    verdeSucesso: "#059669",
    fundoVerdeSuave: "#ECFDF5",
    bordaVerdeSuave: "#A7F3D0",
    ambarAlerta: "#B45309",
    fundoAmbarSuave: "#FFFBEB",
    bordaAmbarSuave: "#FDE68A",
    prataPlatina: "#E2E8F0",
    cinzaAco: "#94A3B8",
    chumbo: "#475569",
    fundoNeutro: "#F8FAFC",
    textoCorpo: "#1E293B",
    branco: "#FFFFFF",
};

function carregarLogoDataUrl() {
    const candidatos = [
        path.join(__dirname, "src/main/resources/remixe_logo.png"),
        path.join(__dirname, "../frontend/src/assets/REMIXE Logo.png"),
        path.join(__dirname, "../frontend/public/REMIXE Logo.png"),
    ];
    for (const c of candidatos) {
        if (fs.existsSync(c)) {
            try {
                const b64 = fs.readFileSync(c).toString("base64");
                return `data:image/png;base64,${b64}`;
            } catch {}
        }
    }
    return null;
}

const LOGO_DATA_URL = carregarLogoDataUrl();

const PYTHON_DIR =
    process.env.SHORTS_SCRIPT_DIR ||
    "C:/Users/Rafael/.gemini/antigravity/scratch/AI-Youtube-Shorts-Generator";
const CANDIDATO_PY_WIN = path.join(PYTHON_DIR, "venv/Scripts/python.exe");
const CANDIDATO_PY_LINUX = path.join(PYTHON_DIR, "venv/bin/python");
const PYTHON_EXE =
    process.env.PYTHON_BIN ||
    (fs.existsSync(CANDIDATO_PY_WIN)
        ? CANDIDATO_PY_WIN
        : fs.existsSync(CANDIDATO_PY_LINUX)
        ? CANDIDATO_PY_LINUX
        : "python3");

function carregarConfigIaUnificada() {
    const envMapa = { ...process.env };
    const envPaths = [
        path.join(PYTHON_DIR, ".env"),
        path.join(__dirname, ".env"),
    ];
    for (const p of envPaths) {
        if (fs.existsSync(p)) {
            try {
                const linhas = fs.readFileSync(p, "utf-8").split(/\r?\n/);
                for (const l of linhas) {
                    const trim = l.trim();
                    if (!trim || trim.startsWith("#") || !trim.includes("=")) continue;
                    const idx = trim.indexOf("=");
                    const chave = trim.slice(0, idx).trim();
                    const valor = trim.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
                    if (!envMapa[chave]) {
                        envMapa[chave] = valor;
                    }
                }
            } catch {}
        }
    }

    const chavesGemini = [];
    const brutoKeys = [envMapa.GEMINI_API_KEYS || "", envMapa.GEMINI_API_KEY || ""].join(",");
    for (const k of brutoKeys.split(/[,;\n]/)) {
        const limpa = k.trim();
        if (limpa && !chavesGemini.includes(limpa)) {
            chavesGemini.push(limpa);
        }
    }

    return {
        geminiKeys: chavesGemini,
        geminiModel: (envMapa.GEMINI_MODEL || "gemini-3.8-flash").trim(),
        openAiKey: (envMapa.OPENAI_API_KEY || "").trim(),
        openAiModel: (envMapa.OPENAI_MODEL || "gpt-4o-mini").trim(),
        groqKey: (envMapa.GROQ_API_KEY || "").trim(),
        groqModel: (envMapa.GROQ_MODEL || "llama-3.3-70b-versatile").trim(),
    };
}

const CONFIG_IA = carregarConfigIaUnificada();
let cursorRoundRobin = 0;

function extrairJsonLimpo(textoBruto) {
    let limpo = String(textoBruto || "").trim();
    limpo = limpo.replace(/^```json/i, "").replace(/^```/i, "").replace(/```$/i, "").trim();
    const ini = limpo.indexOf("{");
    const fim = limpo.lastIndexOf("}");
    if (ini !== -1 && fim !== -1 && fim > ini) {
        limpo = limpo.substring(ini, fim + 1);
    }
    return JSON.parse(limpo);
}

async function fetchComTimeout(url, opcoes, timeoutMs = 55000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...opcoes, signal: controller.signal });
    } finally {
        clearTimeout(id);
    }
}

export async function chamarMotorIaNativo(promptTexto, pastaTemp) {
    // 1. Tenta Gemini direto via HTTP nativo com Round-Robin entre chaves (suporta Tier Pago e múltiplas chaves)
    if (CONFIG_IA.geminiKeys.length > 0) {
        const modelos = Array.from(
            new Set([
                CONFIG_IA.geminiModel,
                "gemini-3.8-flash",
                "gemini-4-hydrogen",
                "gemini-flash-latest",
            ])
        );
        const totalKeys = CONFIG_IA.geminiKeys.length;
        const offsetInicial = cursorRoundRobin++ % totalKeys;

        for (const modelo of modelos) {
            for (let step = 0; step < totalKeys; step++) {
                const apiKey = CONFIG_IA.geminiKeys[(offsetInicial + step) % totalKeys];
                try {
                    const resp = await fetchComTimeout(
                        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "x-goog-api-key": apiKey,
                            },
                            body: JSON.stringify({
                                contents: [{ parts: [{ text: promptTexto }] }],
                                generationConfig: {
                                    temperature: 0.25,
                                    responseMimeType: "application/json",
                                    maxOutputTokens: 16384,
                                },
                            }),
                        },
                        55000
                    );

                    if (resp.ok) {
                        const data = await resp.json();
                        const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
                        if (txt.trim()) {
                            return extrairJsonLimpo(txt);
                        }
                    } else if (resp.status === 404) {
                        break; // modelo indisponível, tenta o próximo modelo
                    }
                } catch {}
            }
        }
    }

    // 2. Failover OpenAI (GPT-4o / GPT-4o-mini)
    if (CONFIG_IA.openAiKey) {
        try {
            const resp = await fetchComTimeout(
                "https://api.openai.com/v1/chat/completions",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CONFIG_IA.openAiKey}`,
                    },
                    body: JSON.stringify({
                        model: CONFIG_IA.openAiModel,
                        temperature: 0.25,
                        max_tokens: 12000,
                        response_format: { type: "json_object" },
                        messages: [{ role: "user", content: promptTexto }],
                    }),
                },
                55000
            );
            if (resp.ok) {
                const data = await resp.json();
                const txt = data?.choices?.[0]?.message?.content || "";
                if (txt.trim()) return extrairJsonLimpo(txt);
            }
        } catch {}
    }

    // 3. Failover Groq (Llama 3.3 70B Versatile)
    if (CONFIG_IA.groqKey) {
        try {
            const resp = await fetchComTimeout(
                "https://api.groq.com/openai/v1/chat/completions",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${CONFIG_IA.groqKey}`,
                    },
                    body: JSON.stringify({
                        model: CONFIG_IA.groqModel,
                        temperature: 0.25,
                        max_tokens: 8192,
                        response_format: { type: "json_object" },
                        messages: [{ role: "user", content: promptTexto }],
                    }),
                },
                45000
            );
            if (resp.ok) {
                const data = await resp.json();
                const txt = data?.choices?.[0]?.message?.content || "";
                if (txt.trim()) return extrairJsonLimpo(txt);
            }
        } catch {}
    }

    // 4. Fallback legado via Python caso necessário
    return chamarGeminiViaPython(promptTexto, pastaTemp);
}

export function chamarGeminiViaPython(promptTexto, pastaTemp) {
    const idUnico = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const arqPrompt = path.join(pastaTemp, `prompt_${idUnico}.txt`);
    const arqResposta = path.join(pastaTemp, `resp_${idUnico}.json`);
    fs.writeFileSync(arqPrompt, promptTexto, "utf-8");
    try {
        const codigoPy = [
            "import sys",
            "from pathlib import Path",
            "from shorts_generator.local.llm import call_local_llm",
            "texto = Path(sys.argv[1]).read_text(encoding='utf-8')",
            "resp = call_local_llm(texto)",
            "Path(sys.argv[2]).write_text(resp, encoding='utf-8')",
        ].join("; ");

        execFileSync(PYTHON_EXE, ["-c", codigoPy, arqPrompt, arqResposta], {
            cwd: PYTHON_DIR,
            encoding: "utf-8",
            timeout: 180000,
            maxBuffer: 20 * 1024 * 1024,
        });

        return extrairJsonLimpo(fs.readFileSync(arqResposta, "utf-8"));
    } finally {
        for (const f of [arqPrompt, arqResposta]) {
            if (fs.existsSync(f)) {
                try {
                    fs.unlinkSync(f);
                } catch {}
            }
        }
    }
}

export async function extrairTextoPDF(caminhoDoArquivo) {
    const bufferArquivo = await fs.promises.readFile(caminhoDoArquivo);
    const uint8 = new Uint8Array(bufferArquivo);
    try {
        const { text, totalPages } = await extractText(uint8, { mergePages: false });
        const paginas = Array.isArray(text)
            ? text.map((p) => String(p || "").trim())
            : [String(text || "").trim()];
        const texto = paginas
            .map((p, idx) => (p ? `[Página ${idx + 1}]\n${p}` : ""))
            .filter(Boolean)
            .join("\n\n");
        return {
            texto,
            paginas,
            totalPaginas: Number(totalPages || paginas.length || 1),
        };
    } catch {
        const { text } = await extractText(uint8);
        const texto = Array.isArray(text) ? text.join("\n") : String(text || "");
        return { texto, paginas: [texto], totalPaginas: 1 };
    }
}

async function extrairTextoPdfViaGeminiMultimodal(caminhoDoArquivo, tituloBase) {
    if (CONFIG_IA.geminiKeys.length === 0) return "";
    try {
        const stat = fs.statSync(caminhoDoArquivo);
        if (stat.size > 18 * 1024 * 1024) return "";
        const base64Pdf = fs.readFileSync(caminhoDoArquivo).toString("base64");
        const modelos = Array.from(
            new Set([CONFIG_IA.geminiModel, "gemini-3.8-flash", "gemini-4-hydrogen", "gemini-flash-latest"])
        );
        const apiKey = CONFIG_IA.geminiKeys[cursorRoundRobin++ % CONFIG_IA.geminiKeys.length];
        for (const modelo of modelos) {
            try {
                const resp = await fetchComTimeout(
                    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "x-goog-api-key": apiKey,
                        },
                        body: JSON.stringify({
                            contents: [
                                {
                                    parts: [
                                        {
                                            inlineData: {
                                                mimeType: "application/pdf",
                                                data: base64Pdf,
                                            },
                                        },
                                        {
                                            text: `Extraia e transcreva de forma estruturada todo o conteúdo educacional deste PDF ("${tituloBase}"), preservando títulos de capítulos, regras, tabelas e pontos-chave em português do Brasil.`,
                                        },
                                    ],
                                },
                            ],
                            generationConfig: { temperature: 0.1, maxOutputTokens: 16384 },
                        }),
                    },
                    75000
                );
                if (!resp.ok) continue;
                const data = await resp.json();
                const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
                if (texto.trim().length > 100) return texto.trim();
            } catch {}
        }
    } catch {}
    return "";
}

async function segmentarDocumentoPdfEmModulos(tituloBase, paginas, textoCompleto, pastaTemp) {
    const textoLimpo = String(textoCompleto || "").trim();
    if (textoLimpo.length < 2600 && (paginas?.length || 1) < 3) {
        return [{ index: 1, titulo: tituloBase, conteudo: textoLimpo }];
    }

    const amostraParaIa = textoLimpo.slice(0, 45000);
    const qtdIdeal = Math.min(6, Math.max(2, Math.round(textoLimpo.length / 4500)));

    try {
        const promptSegmentacao = `Você é um designer instrucional corporativo sênior.
Analise o conteúdo completo extraído do documento PDF "${tituloBase}" e divida-o em ${qtdIdeal} módulos/aulas didáticas sequenciais e bem estruturadas (entre 2 e 6 módulos).

Regras obrigatórias:
1. Cada módulo deve cobrir uma parte real e coesa do documento (sem inventar assuntos fora do texto).
2. Para cada módulo, forneça um "titulo" curto e profissional (ex.: "Módulo 1: Fundamentos e Escopo") e um "conteudo" completo e detalhado reunindo todas as informações, regras, passos e conceitos daquela seção do PDF.
3. Responda APENAS com JSON válido no formato:
{
  "modulos": [
    { "titulo": "...", "conteudo": "..." }
  ]
}

CONTEÚDO DO PDF:
${amostraParaIa}`;

        const resp = await chamarMotorIaNativo(promptSegmentacao, pastaTemp);
        const modulos = Array.isArray(resp?.modulos) ? resp.modulos : [];
        const validos = modulos.filter((m) => m?.titulo && String(m?.conteudo || "").trim().length >= 120);
        if (validos.length >= 2) {
            return validos.slice(0, 6).map((m, idx) => ({
                index: idx + 1,
                titulo: String(m.titulo).trim(),
                conteudo: String(m.conteudo).trim(),
            }));
        }
    } catch (err) {
        console.warn("Segmentação IA de PDF usará fallback determinístico:", err.message);
    }

    // Fallback determinístico por blocos proporcionais para nunca perder conteúdo do PDF
    const partesAlvo = Math.min(4, Math.max(2, Math.ceil(textoLimpo.length / 7000)));
    const tamBloco = Math.ceil(textoLimpo.length / partesAlvo);
    const resultado = [];
    for (let i = 0; i < partesAlvo; i++) {
        const fatia = textoLimpo.slice(i * tamBloco, (i + 1) * tamBloco).trim();
        if (!fatia) continue;
        resultado.push({
            index: resultado.length + 1,
            titulo: `${tituloBase} — Parte ${resultado.length + 1}`,
            conteudo: fatia,
        });
    }
    return resultado.length > 0 ? resultado : [{ index: 1, titulo: tituloBase, conteudo: textoLimpo }];
}

export async function extrairTextoPPTX(caminhoDoArquivo) {
    const documento = await Officeparser.parseOffice(caminhoDoArquivo);
    let textoFormatado = await documento.to("text");
    return String(textoFormatado.value || "").trim();
}

function criarMarcaDaguaPaginaA4() {
    return (_currentPage, pageSize) => {
        const elementos = [
            {
                canvas: [
                    {
                        type: "rect",
                        x: 0,
                        y: 0,
                        w: pageSize.width * 0.65,
                        h: 5,
                        color: CORES_PDF.azulCorporativo,
                    },
                    {
                        type: "rect",
                        x: pageSize.width * 0.65,
                        y: 0,
                        w: pageSize.width * 0.35,
                        h: 5,
                        color: CORES_PDF.violetaEletrico,
                    },
                ],
            },
        ];
        if (LOGO_DATA_URL) {
            elementos.push({
                image: LOGO_DATA_URL,
                width: 22,
                opacity: 0.18,
                absolutePosition: { x: pageSize.width - 66, y: 18 },
            });
        }
        return elementos;
    };
}

function criarRodapePadraoA4(rotuloDocumento, nomeCurso = "") {
    return (currentPage, pageCount) => {
        const sufixoCurso = nomeCurso ? ` • ${nomeCurso.slice(0, 42)}` : "";
        const esquerda = LOGO_DATA_URL
            ? {
                  columns: [
                      {
                          image: LOGO_DATA_URL,
                          width: 13,
                          opacity: 0.7,
                          margin: [0, 0, 6, 0],
                      },
                      {
                          text: `REMIXE • ${rotuloDocumento}${sufixoCurso}`,
                          fontSize: 8,
                          color: CORES_PDF.chumbo,
                          margin: [0, 2, 0, 0],
                      },
                  ],
                  margin: [44, 14, 0, 0],
              }
            : {
                  text: `REMIXE • ${rotuloDocumento}${sufixoCurso}`,
                  fontSize: 8,
                  color: CORES_PDF.chumbo,
                  margin: [44, 16, 0, 0],
              };

        return {
            columns: [
                esquerda,
                {
                    text: `Página ${currentPage} de ${pageCount}`,
                    fontSize: 8,
                    bold: true,
                    color: CORES_PDF.azulCorporativo,
                    alignment: "right",
                    margin: [0, 16, 44, 0],
                },
            ],
        };
    };
}

function criarBannerHeroA4({ seloSuperior, tituloAula, nomeCurso, subtituloExtra, corPrimaria = CORES_PDF.azulNoturno }) {
    return {
        table: {
            widths: ["*"],
            body: [
                [
                    {
                        stack: [
                            {
                                text: seloSuperior,
                                fontSize: 8.5,
                                bold: true,
                                characterSpacing: 0.8,
                                color: CORES_PDF.roxoClaro,
                                margin: [0, 0, 0, 6],
                            },
                            {
                                text: tituloAula,
                                fontSize: 20,
                                bold: true,
                                color: CORES_PDF.branco,
                                lineHeight: 1.18,
                                margin: [0, 0, 0, 6],
                            },
                            {
                                text: `Trilha Corporativa: ${nomeCurso}`,
                                fontSize: 10.5,
                                color: CORES_PDF.prataPlatina,
                                margin: [0, 0, 0, subtituloExtra ? 6 : 0],
                            },
                            ...(subtituloExtra
                                ? [
                                      {
                                          text: subtituloExtra,
                                          fontSize: 9.5,
                                          italics: true,
                                          color: CORES_PDF.cinzaAco,
                                      },
                                  ]
                                : []),
                        ],
                        fillColor: corPrimaria,
                        margin: [18, 16, 18, 16],
                    },
                ],
            ],
        },
        layout: {
            hLineWidth: (i) => (i === 1 ? 3 : 0),
            vLineWidth: () => 0,
            hLineColor: () => CORES_PDF.violetaEletrico,
        },
        margin: [0, 0, 0, 14],
    };
}

function criarFaixaMetadadosKpi(colunas) {
    return {
        table: {
            widths: colunas.map(() => "*"),
            body: [
                colunas.map((col) => ({
                    stack: [
                        {
                            text: col.rotulo.toUpperCase(),
                            fontSize: 7.5,
                            bold: true,
                            characterSpacing: 0.5,
                            color: CORES_PDF.violetaEletrico,
                            margin: [0, 0, 0, 3],
                        },
                        {
                            text: col.valor,
                            fontSize: 9.5,
                            bold: true,
                            color: CORES_PDF.azulNoturno,
                            lineHeight: 1.25,
                        },
                    ],
                    fillColor: CORES_PDF.fundoNeutro,
                    margin: [10, 8, 10, 8],
                })),
            ],
        },
        layout: {
            hLineWidth: () => 0.8,
            vLineWidth: () => 0.8,
            hLineColor: () => CORES_PDF.prataPlatina,
            vLineColor: () => CORES_PDF.prataPlatina,
        },
        margin: [0, 0, 0, 18],
    };
}

function criarTituloSecao(numeroStr, titulo) {
    return {
        table: {
            widths: [26, "*"],
            body: [
                [
                    {
                        text: numeroStr,
                        fontSize: 10,
                        bold: true,
                        color: CORES_PDF.branco,
                        alignment: "center",
                        fillColor: CORES_PDF.azulCorporativo,
                        margin: [0, 4, 0, 4],
                    },
                    {
                        text: titulo,
                        fontSize: 13.5,
                        bold: true,
                        color: CORES_PDF.azulNoturno,
                        margin: [8, 3, 0, 3],
                    },
                ],
            ],
        },
        layout: {
            hLineWidth: (i) => (i === 1 ? 1.5 : 0),
            vLineWidth: () => 0,
            hLineColor: () => CORES_PDF.prataPlatina,
        },
        margin: [0, 8, 0, 10],
    };
}

function separarTermoEDescricao(textoBruto, prefixoPadrao = "Conceito") {
    const limpo = String(textoBruto || "").normalize("NFKC").trim();
    const idx = limpo.indexOf(":");
    if (idx > 1 && idx < 65) {
        return {
            termo: limpo.slice(0, idx).trim(),
            descricao: limpo.slice(idx + 1).trim(),
        };
    }
    return {
        termo: prefixoPadrao,
        descricao: limpo,
    };
}

/**
 * Gera PDF de Documentação Técnica & Manual Oficial de Consulta da Aula (A4 Executivo)
 */
export async function gerarDocumentacaoPDF(dadosDoc, dadosResumo, item, caminhoDestino) {
    const tituloAula = (`Módulo ${item.index} • ${item.titulo || "Aula"}`).normalize("NFKC");
    const nomeCurso = (item.tituloCurso || "Curso REMIXE").normalize("NFKC");

    const especificacao = (
        dadosDoc?.especificacaoCompleta ||
        dadosResumo?.introducao ||
        ""
    )
        .normalize("NFKC")
        .trim();

    const arquitetura = (dadosDoc?.arquiteturaEFluxo || "").normalize("NFKC").trim();

    const regras =
        Array.isArray(dadosDoc?.regrasESintaxe) && dadosDoc.regrasESintaxe.length > 0
            ? dadosDoc.regrasESintaxe
            : dadosResumo?.conceitosChave || [];

    const passoAPasso =
        Array.isArray(dadosDoc?.guiaPassoAPasso) && dadosDoc.guiaPassoAPasso.length > 0
            ? dadosDoc.guiaPassoAPasso
            : dadosResumo?.dicasEBoasPraticas || [];

    const faqs = Array.isArray(dadosDoc?.perguntasFrequentes) ? dadosDoc.perguntasFrequentes : [];
    const glossario = Array.isArray(dadosDoc?.glossario) ? dadosDoc.glossario : [];

    const palavrasEstimadas = (especificacao + " " + regras.join(" ") + " " + passoAPasso.join(" ")).split(/\s+/).length;
    const minLeitura = Math.max(4, Math.ceil(palavrasEstimadas / 140));

    const content = [
        criarBannerHeroA4({
            seloSuperior: "MANUAL TÉCNICO & DOCUMENTAÇÃO DE CONSULTA • REMIXE",
            tituloAula,
            nomeCurso,
            subtituloExtra: "Documento estruturado de referência rápida, regras operacionais e resolução de dúvidas.",
            corPrimaria: CORES_PDF.azulNoturno,
        }),
        criarFaixaMetadadosKpi([
            { rotulo: "Tipo de Material", valor: "Referência Técnica Oficial" },
            { rotulo: "Tempo de Consulta", valor: `~${minLeitura} min de leitura` },
            { rotulo: "Uso Recomendado", valor: "Consulta durante execução" },
        ]),
        criarTituloSecao("01", "Especificação Técnica & Funcionamento"),
        {
            text: especificacao,
            fontSize: 11,
            color: CORES_PDF.textoCorpo,
            lineHeight: 1.48,
            margin: [0, 0, 0, arquitetura ? 10 : 16],
        },
    ];

    if (arquitetura) {
        content.push({
            table: {
                widths: ["*"],
                body: [
                    [
                        {
                            stack: [
                                {
                                    text: "VISÃO DE ARQUITETURA & FLUXO OPERACIONAL",
                                    fontSize: 8.5,
                                    bold: true,
                                    color: CORES_PDF.azulCorporativo,
                                    margin: [0, 0, 0, 4],
                                },
                                {
                                    text: arquitetura,
                                    fontSize: 10.5,
                                    color: CORES_PDF.textoCorpo,
                                    lineHeight: 1.42,
                                },
                            ],
                            fillColor: CORES_PDF.azulSuaveFundo,
                            margin: [12, 10, 12, 10],
                        },
                    ],
                ],
            },
            layout: {
                hLineWidth: () => 0.5,
                vLineWidth: (i) => (i === 0 ? 3.5 : 0.5),
                hLineColor: () => CORES_PDF.azulSuaveBorda,
                vLineColor: (i) => (i === 0 ? CORES_PDF.azulDigital : CORES_PDF.azulSuaveBorda),
            },
            margin: [0, 0, 0, 16],
        });
    }

    if (regras.length > 0) {
        content.push(criarTituloSecao("02", "Diretrizes, Regras e Especificações"));

        const linhasTabelaRegras = [
            [
                {
                    text: "DIRETRIZ / COMPONENTE",
                    fontSize: 9,
                    bold: true,
                    color: CORES_PDF.branco,
                    fillColor: CORES_PDF.azulCorporativo,
                    margin: [8, 6, 8, 6],
                },
                {
                    text: "ESPECIFICAÇÃO E REGRA DE APLICAÇÃO",
                    fontSize: 9,
                    bold: true,
                    color: CORES_PDF.branco,
                    fillColor: CORES_PDF.azulCorporativo,
                    margin: [8, 6, 8, 6],
                },
            ],
        ];

        regras.forEach((r, idx) => {
            const { termo, descricao } = separarTermoEDescricao(r, `Regra #${idx + 1}`);
            const fundoLinha = idx % 2 === 0 ? CORES_PDF.branco : CORES_PDF.fundoNeutro;
            linhasTabelaRegras.push([
                {
                    text: termo,
                    fontSize: 10,
                    bold: true,
                    color: CORES_PDF.azulNoturno,
                    fillColor: fundoLinha,
                    margin: [8, 7, 8, 7],
                },
                {
                    text: descricao,
                    fontSize: 10,
                    color: CORES_PDF.textoCorpo,
                    lineHeight: 1.38,
                    fillColor: fundoLinha,
                    margin: [8, 7, 8, 7],
                },
            ]);
        });

        content.push({
            table: {
                headerRows: 1,
                widths: [145, "*"],
                body: linhasTabelaRegras,
            },
            layout: {
                hLineWidth: () => 0.6,
                vLineWidth: () => 0.6,
                hLineColor: () => CORES_PDF.prataPlatina,
                vLineColor: () => CORES_PDF.prataPlatina,
            },
            margin: [0, 0, 0, 16],
        });
    }

    if (passoAPasso.length > 0) {
        content.push(criarTituloSecao("03", "Roteiro Passo a Passo de Implementação"));

        passoAPasso.forEach((p, idx) => {
            const textoPasso = String(p).normalize("NFKC").replace(/^\d+[\).\-\s]+/, "").trim();
            content.push({
                table: {
                    widths: [54, "*"],
                    body: [
                        [
                            {
                                text: `ETAPA ${idx + 1}`,
                                fontSize: 8.5,
                                bold: true,
                                color: CORES_PDF.violetaEletrico,
                                fillColor: CORES_PDF.fundoRoxoSuave,
                                alignment: "center",
                                margin: [4, 9, 4, 9],
                            },
                            {
                                text: textoPasso,
                                fontSize: 10.5,
                                color: CORES_PDF.textoCorpo,
                                lineHeight: 1.4,
                                fillColor: CORES_PDF.branco,
                                margin: [10, 8, 10, 8],
                            },
                        ],
                    ],
                },
                layout: {
                    hLineWidth: () => 0.6,
                    vLineWidth: () => 0.6,
                    hLineColor: () => CORES_PDF.bordaRoxoSuave,
                    vLineColor: () => CORES_PDF.bordaRoxoSuave,
                },
                margin: [0, 0, 0, 7],
            });
        });
    }

    if (faqs.length > 0) {
        content.push(criarTituloSecao("04", "Perguntas Frequentes & Troubleshooting (FAQ)"));

        faqs.forEach((f, idx) => {
            const perg = (f.pergunta || `Dúvida ${idx + 1}`).normalize("NFKC");
            const resp = (f.resposta || "").normalize("NFKC");
            content.push({
                table: {
                    widths: ["*"],
                    body: [
                        [
                            {
                                stack: [
                                    {
                                        text: `P${idx + 1}. ${perg}`,
                                        fontSize: 11,
                                        bold: true,
                                        color: CORES_PDF.roxoProfundo,
                                        margin: [0, 0, 0, 4],
                                    },
                                    {
                                        text: resp,
                                        fontSize: 10.5,
                                        color: CORES_PDF.textoCorpo,
                                        lineHeight: 1.42,
                                    },
                                ],
                                fillColor: CORES_PDF.fundoRoxoSuave,
                                margin: [12, 9, 12, 9],
                            },
                        ],
                    ],
                },
                layout: {
                    hLineWidth: () => 0.5,
                    vLineWidth: (i) => (i === 0 ? 3.5 : 0.5),
                    hLineColor: () => CORES_PDF.bordaRoxoSuave,
                    vLineColor: (i) => (i === 0 ? CORES_PDF.violetaEletrico : CORES_PDF.bordaRoxoSuave),
                },
                margin: [0, 0, 0, 9],
            });
        });
    }

    if (glossario.length > 0) {
        content.push(criarTituloSecao("05", "Glossário Executivo de Termos da Aula"));

        const bodyGlossario = [
            [
                {
                    text: "TERMO TÉCNICO",
                    fontSize: 8.5,
                    bold: true,
                    color: CORES_PDF.branco,
                    fillColor: CORES_PDF.azulNoturno,
                    margin: [8, 5, 8, 5],
                },
                {
                    text: "DEFINIÇÃO CLARA",
                    fontSize: 8.5,
                    bold: true,
                    color: CORES_PDF.branco,
                    fillColor: CORES_PDF.azulNoturno,
                    margin: [8, 5, 8, 5],
                },
            ],
        ];

        glossario.forEach((g, idx) => {
            const { termo, descricao } = separarTermoEDescricao(g, `Termo ${idx + 1}`);
            const bg = idx % 2 === 0 ? CORES_PDF.branco : CORES_PDF.fundoNeutro;
            bodyGlossario.push([
                {
                    text: termo,
                    fontSize: 9.5,
                    bold: true,
                    color: CORES_PDF.azulCorporativo,
                    fillColor: bg,
                    margin: [8, 6, 8, 6],
                },
                {
                    text: descricao,
                    fontSize: 9.5,
                    color: CORES_PDF.chumbo,
                    lineHeight: 1.35,
                    fillColor: bg,
                    margin: [8, 6, 8, 6],
                },
            ]);
        });

        content.push({
            table: {
                headerRows: 1,
                widths: [135, "*"],
                body: bodyGlossario,
            },
            layout: {
                hLineWidth: () => 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => CORES_PDF.prataPlatina,
                vLineColor: () => CORES_PDF.prataPlatina,
            },
            margin: [0, 0, 0, 10],
        });
    }

    const docDefinition = {
        pageSize: "A4",
        pageMargins: [44, 44, 44, 52],
        background: criarMarcaDaguaPaginaA4(),
        footer: criarRodapePadraoA4("Documentação Técnica Oficial", nomeCurso),
        content,
    };
    await pdfmake.createPdf(docDefinition).write(caminhoDestino);
}

/**
 * Gera PDF de Apostila Executiva & Resumo Prático (Estilo E-book Corporativo REMIXE)
 */
export async function gerarResumoPDF(dadosResumo, item, caminhoDestino) {
    const tituloAula = (`Módulo ${item.index} • ${item.titulo || "Aula"}`).normalize("NFKC");
    const nomeCurso = (item.tituloCurso || "Curso REMIXE").normalize("NFKC");

    const introducao = (dadosResumo.introducao || dadosResumo.resumo || "").normalize("NFKC").trim();
    const objetivo = (
        dadosResumo.objetivoAprendizagem ||
        `Dominar e aplicar ${item.titulo || "os conceitos desta aula"} com segurança em cenários corporativos.`
    )
        .normalize("NFKC")
        .trim();
    const conceitos = Array.isArray(dadosResumo.conceitosChave) ? dadosResumo.conceitosChave : [];
    const exemplos = Array.isArray(dadosResumo.exemplosPraticos) ? dadosResumo.exemplosPraticos : [];
    const boasPraticas = Array.isArray(dadosResumo.dicasEBoasPraticas) ? dadosResumo.dicasEBoasPraticas : [];
    const errosComuns = Array.isArray(dadosResumo.errosComuns) ? dadosResumo.errosComuns : [];
    const checklist = Array.isArray(dadosResumo.checklistPratico) ? dadosResumo.checklistPratico : [];
    const conclusao = (dadosResumo.conclusao || "").normalize("NFKC").trim();

    const palavrasTotais = (introducao + " " + conceitos.join(" ") + " " + boasPraticas.join(" ")).split(/\s+/).length;
    const tempoLeitura = Math.max(5, Math.ceil(palavrasTotais / 130));

    const content = [
        criarBannerHeroA4({
            seloSuperior: "E-BOOK DE ESTUDO & GUIA EXECUTIVO • REMIXE",
            tituloAula,
            nomeCurso,
            subtituloExtra: objetivo,
            corPrimaria: CORES_PDF.azulCorporativo,
        }),
        criarFaixaMetadadosKpi([
            { rotulo: "Formato Pedagógico", valor: "Apostila Sintética & Prática" },
            { rotulo: "Tempo de Estudo", valor: `~${tempoLeitura} min de leitura ativa` },
            { rotulo: "Foco Principal", valor: "Retenção rápida e execução" },
        ]),
        criarTituloSecao("01", "Contextualização Executiva & Visão Geral"),
        {
            text: introducao,
            fontSize: 11,
            color: CORES_PDF.textoCorpo,
            lineHeight: 1.5,
            margin: [0, 0, 0, 14],
        },
    ];

    if (conceitos.length > 0) {
        content.push(criarTituloSecao("02", "Pilares e Conceitos-Chave da Aula"));

        conceitos.forEach((c, idx) => {
            const { termo, descricao } = separarTermoEDescricao(c, `Conceito Essencial ${idx + 1}`);
            content.push({
                table: {
                    widths: [34, "*"],
                    body: [
                        [
                            {
                                text: `0${idx + 1}`,
                                fontSize: 12,
                                bold: true,
                                color: CORES_PDF.violetaEletrico,
                                alignment: "center",
                                fillColor: CORES_PDF.fundoRoxoSuave,
                                margin: [0, 10, 0, 10],
                            },
                            {
                                stack: [
                                    {
                                        text: termo,
                                        fontSize: 11,
                                        bold: true,
                                        color: CORES_PDF.azulNoturno,
                                        margin: [0, 0, 0, 3],
                                    },
                                    {
                                        text: descricao,
                                        fontSize: 10.5,
                                        color: CORES_PDF.textoCorpo,
                                        lineHeight: 1.4,
                                    },
                                ],
                                fillColor: CORES_PDF.branco,
                                margin: [10, 8, 10, 8],
                            },
                        ],
                    ],
                },
                layout: {
                    hLineWidth: () => 0.6,
                    vLineWidth: () => 0.6,
                    hLineColor: () => CORES_PDF.prataPlatina,
                    vLineColor: () => CORES_PDF.prataPlatina,
                },
                margin: [0, 0, 0, 8],
            });
        });
    }

    if (exemplos.length > 0) {
        content.push(criarTituloSecao("03", "Casos Práticos & Aplicação no Dia a Dia"));

        exemplos.forEach((ex, i) => {
            const tituloEx = (ex.titulo || `Caso Prático ${i + 1}`).normalize("NFKC");
            const descEx = (ex.descricao || ex.exemplo || String(ex)).normalize("NFKC");
            const aplicacaoEx = (ex.aplicacao || "").normalize("NFKC");
            const pareceCodigoOuPassos = descEx.includes("\n") || /[{};()=>]|^\s*1\./m.test(descEx);

            const stackCard = [
                {
                    text: `CASO PRÁTICO ${i + 1} • ${tituloEx.toUpperCase()}`,
                    fontSize: 9.5,
                    bold: true,
                    color: CORES_PDF.violetaEletrico,
                    margin: [0, 0, 0, 6],
                },
            ];

            if (pareceCodigoOuPassos) {
                stackCard.push({
                    table: {
                        widths: ["*"],
                        body: [
                            [
                                {
                                    text: descEx,
                                    fontSize: 9.8,
                                    color: CORES_PDF.prataPlatina,
                                    fillColor: CORES_PDF.azulEscuroCard,
                                    lineHeight: 1.42,
                                    margin: [10, 8, 10, 8],
                                },
                            ],
                        ],
                    },
                    layout: "noBorders",
                    margin: [0, 0, 0, aplicacaoEx ? 8 : 0],
                });
            } else {
                stackCard.push({
                    text: descEx,
                    fontSize: 10.5,
                    color: CORES_PDF.textoCorpo,
                    lineHeight: 1.44,
                    margin: [0, 0, 0, aplicacaoEx ? 6 : 0],
                });
            }

            if (aplicacaoEx) {
                stackCard.push({
                    text: `Onde gera valor real: ${aplicacaoEx}`,
                    fontSize: 10,
                    bold: true,
                    color: CORES_PDF.azulCorporativo,
                });
            }

            content.push({
                table: {
                    widths: ["*"],
                    body: [[{ stack: stackCard, fillColor: CORES_PDF.fundoNeutro, margin: [12, 10, 12, 10] }]],
                },
                layout: {
                    hLineWidth: () => 0.6,
                    vLineWidth: (idx) => (idx === 0 ? 3.5 : 0.6),
                    hLineColor: () => CORES_PDF.prataPlatina,
                    vLineColor: (idx) => (idx === 0 ? CORES_PDF.azulCorporativo : CORES_PDF.prataPlatina),
                },
                margin: [0, 0, 0, 11],
            });
        });
    }

    if (boasPraticas.length > 0 || errosComuns.length > 0) {
        content.push(criarTituloSecao("04", "Matriz de Decisão: Boas Práticas vs. Armadilhas"));

        if (errosComuns.length > 0 && boasPraticas.length > 0) {
            const maxLinhas = Math.max(boasPraticas.length, errosComuns.length);
            const bodyMatriz = [
                [
                    {
                        text: "RECOMENDADO (BOAS PRÁTICAS)",
                        fontSize: 9,
                        bold: true,
                        color: CORES_PDF.verdeSucesso,
                        fillColor: CORES_PDF.fundoVerdeSuave,
                        margin: [8, 6, 8, 6],
                    },
                    {
                        text: "EVITAR (ARMADILHAS COMUNS)",
                        fontSize: 9,
                        bold: true,
                        color: CORES_PDF.ambarAlerta,
                        fillColor: CORES_PDF.fundoAmbarSuave,
                        margin: [8, 6, 8, 6],
                    },
                ],
            ];

            for (let i = 0; i < maxLinhas; i++) {
                bodyMatriz.push([
                    {
                        text: boasPraticas[i] ? `• ${String(boasPraticas[i]).normalize("NFKC")}` : "—",
                        fontSize: 10,
                        color: CORES_PDF.textoCorpo,
                        lineHeight: 1.38,
                        margin: [8, 7, 8, 7],
                    },
                    {
                        text: errosComuns[i] ? `• ${String(errosComuns[i]).normalize("NFKC")}` : "—",
                        fontSize: 10,
                        color: CORES_PDF.textoCorpo,
                        lineHeight: 1.38,
                        margin: [8, 7, 8, 7],
                    },
                ]);
            }

            content.push({
                table: {
                    headerRows: 1,
                    widths: ["*", "*"],
                    body: bodyMatriz,
                },
                layout: {
                    hLineWidth: () => 0.6,
                    vLineWidth: () => 0.6,
                    hLineColor: () => CORES_PDF.prataPlatina,
                    vLineColor: () => CORES_PDF.prataPlatina,
                },
                margin: [0, 0, 0, 14],
            });
        } else {
            content.push({
                ul: boasPraticas.map((bp) => ({
                    text: String(bp).normalize("NFKC"),
                    fontSize: 10.5,
                    color: CORES_PDF.textoCorpo,
                    lineHeight: 1.42,
                    margin: [0, 0, 0, 6],
                })),
                margin: [8, 0, 0, 14],
            });
        }
    }

    const itensChecklist =
        checklist.length > 0
            ? checklist
            : boasPraticas.slice(0, 3).map((b) => `Validar na prática: ${b}`);

    if (itensChecklist.length > 0) {
        content.push(criarTituloSecao("05", "Checklist de Aplicação Imediata"));
        content.push({
            table: {
                widths: ["*"],
                body: [
                    [
                        {
                            stack: itensChecklist.map((chk) => ({
                                text: `[  ]  ${String(chk).normalize("NFKC")}`,
                                fontSize: 10.2,
                                bold: true,
                                color: CORES_PDF.azulNoturno,
                                margin: [0, 3, 0, 4],
                            })),
                            fillColor: CORES_PDF.fundoRoxoSuave,
                            margin: [12, 10, 12, 10],
                        },
                    ],
                ],
            },
            layout: {
                hLineWidth: () => 0.6,
                vLineWidth: () => 0.6,
                hLineColor: () => CORES_PDF.bordaRoxoSuave,
                vLineColor: () => CORES_PDF.bordaRoxoSuave,
            },
            margin: [0, 0, 0, 14],
        });
    }

    if (conclusao) {
        content.push({
            table: {
                widths: ["*"],
                body: [
                    [
                        {
                            stack: [
                                {
                                    text: "SÍNTESE EXECUTIVA PARA LEVAR COM VOCÊ",
                                    fontSize: 8.5,
                                    bold: true,
                                    color: CORES_PDF.roxoClaro,
                                    margin: [0, 0, 0, 4],
                                },
                                {
                                    text: conclusao,
                                    fontSize: 10.8,
                                    color: CORES_PDF.branco,
                                    lineHeight: 1.44,
                                },
                            ],
                            fillColor: CORES_PDF.azulNoturno,
                            margin: [14, 12, 14, 12],
                        },
                    ],
                ],
            },
            layout: "noBorders",
        });
    }

    const docDefinition = {
        pageSize: "A4",
        pageMargins: [44, 44, 44, 52],
        background: criarMarcaDaguaPaginaA4(),
        footer: criarRodapePadraoA4("Apostila Executiva & Guia Prático", nomeCurso),
        content,
    };

    await pdfmake.createPdf(docDefinition).write(caminhoDestino);
}

/**
 * Gera Apresentação Executiva 16:9 em PDF com design rico estilo Deck Corporativo
 */
export async function gerarSlidesPDF(dadosApresentacao, caminhoDestino) {
    const tituloCapa = (dadosApresentacao.tituloCapa || "Apresentação da Aula").normalize("NFKC");
    const subtituloCapa = (dadosApresentacao.subtituloCapa || "Material Didático Completo • REMIXE").normalize("NFKC");
    const slides = Array.isArray(dadosApresentacao.slides) ? dadosApresentacao.slides : [];

    const content = [
        {
            table: {
                widths: ["*"],
                body: [
                    [
                        {
                            stack: [
                                {
                                    text: "APRESENTAÇÃO EXECUTIVA 16:9 • REMIXE",
                                    fontSize: 11,
                                    bold: true,
                                    characterSpacing: 1.2,
                                    color: CORES_PDF.roxoClaro,
                                    margin: [0, 36, 0, 14],
                                },
                                {
                                    text: tituloCapa,
                                    fontSize: 30,
                                    bold: true,
                                    color: CORES_PDF.branco,
                                    lineHeight: 1.15,
                                    margin: [0, 0, 0, 16],
                                },
                                {
                                    text: subtituloCapa,
                                    fontSize: 14,
                                    color: CORES_PDF.prataPlatina,
                                    lineHeight: 1.35,
                                    margin: [0, 0, 40, 38],
                                },
                                {
                                    text: `${slides.length} SLIDES ESTRUTURADOS  •  EDUCAÇÃO CORPORATIVA MULTIMODAL`,
                                    fontSize: 9.5,
                                    bold: true,
                                    color: CORES_PDF.cinzaAco,
                                    margin: [0, 0, 0, 16],
                                },
                            ],
                            fillColor: CORES_PDF.azulNoturno,
                            margin: [34, 24, 34, 24],
                        },
                    ],
                ],
            },
            layout: {
                hLineWidth: (i) => (i === 1 ? 5 : 0),
                vLineWidth: () => 0,
                hLineColor: () => CORES_PDF.violetaEletrico,
            },
            margin: [0, 18, 0, 0],
        },
    ];

    slides.forEach((item, idx) => {
        const tituloSlide = (item.titulo || `Tópico ${idx + 1}`).normalize("NFKC");
        const explicacaoSlide = (item.explicacao || "").normalize("NFKC").trim();
        const pontos = (item.pontos || []).map((p) => String(p).normalize("NFKC"));

        content.push({
            columns: [
                {
                    text: `SLIDE ${String(idx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`,
                    fontSize: 9.5,
                    bold: true,
                    color: CORES_PDF.violetaEletrico,
                },
                {
                    text: tituloCapa.toUpperCase(),
                    fontSize: 8.5,
                    bold: true,
                    color: CORES_PDF.cinzaAco,
                    alignment: "right",
                },
            ],
            pageBreak: "before",
            margin: [0, 0, 0, 8],
        });

        content.push({
            text: tituloSlide,
            fontSize: 22,
            bold: true,
            color: CORES_PDF.azulNoturno,
            margin: [0, 0, 0, 12],
        });

        if (explicacaoSlide) {
            content.push({
                table: {
                    widths: ["*"],
                    body: [
                        [
                            {
                                text: explicacaoSlide,
                                fontSize: 12.5,
                                color: CORES_PDF.textoCorpo,
                                lineHeight: 1.38,
                                fillColor: CORES_PDF.fundoRoxoSuave,
                                margin: [14, 10, 14, 10],
                            },
                        ],
                    ],
                },
                layout: {
                    hLineWidth: () => 0,
                    vLineWidth: (i) => (i === 0 ? 4 : 0),
                    vLineColor: () => CORES_PDF.violetaEletrico,
                },
                margin: [0, 0, 0, 14],
            });
        }

        if (pontos.length > 0) {
            pontos.forEach((pt, pIdx) => {
                content.push({
                    table: {
                        widths: [28, "*"],
                        body: [
                            [
                                {
                                    text: `${pIdx + 1}`,
                                    fontSize: 11,
                                    bold: true,
                                    color: CORES_PDF.branco,
                                    fillColor: CORES_PDF.azulCorporativo,
                                    alignment: "center",
                                    margin: [0, 7, 0, 7],
                                },
                                {
                                    text: pt,
                                    fontSize: 12.2,
                                    color: CORES_PDF.textoCorpo,
                                    lineHeight: 1.32,
                                    fillColor: CORES_PDF.fundoNeutro,
                                    margin: [12, 7, 12, 7],
                                },
                            ],
                        ],
                    },
                    layout: {
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0.5,
                        hLineColor: () => CORES_PDF.prataPlatina,
                        vLineColor: () => CORES_PDF.prataPlatina,
                    },
                    margin: [0, 0, 0, 8],
                });
            });
        }
    });

    const docDefinition = {
        pageSize: { width: 842, height: 474 },
        pageMargins: [48, 36, 48, 42],
        background: (_currentPage, pageSize) => {
            const elementos = [
                {
                    canvas: [
                        {
                            type: "rect",
                            x: 0,
                            y: 0,
                            w: pageSize.width * 0.65,
                            h: 5,
                            color: CORES_PDF.azulCorporativo,
                        },
                        {
                            type: "rect",
                            x: pageSize.width * 0.65,
                            y: 0,
                            w: pageSize.width * 0.35,
                            h: 5,
                            color: CORES_PDF.violetaEletrico,
                        },
                    ],
                },
            ];
            if (LOGO_DATA_URL) {
                elementos.push({
                    image: LOGO_DATA_URL,
                    width: 24,
                    opacity: 0.25,
                    absolutePosition: { x: pageSize.width - 72, y: 16 },
                });
            }
            return elementos;
        },
        footer: (currentPage, pageCount) => ({
            columns: [
                {
                    text: "REMIXE • Apresentação Executiva Multimodal",
                    fontSize: 8.5,
                    color: CORES_PDF.chumbo,
                    margin: [48, 12, 0, 0],
                },
                {
                    text: `Slide ${currentPage} de ${pageCount}`,
                    fontSize: 8.5,
                    bold: true,
                    color: CORES_PDF.azulCorporativo,
                    alignment: "right",
                    margin: [0, 12, 48, 0],
                },
            ],
        }),
        content,
    };

    await pdfmake.createPdf(docDefinition).write(caminhoDestino);
}

function executarComTimeout(promessa, ms, msgErro = "Tempo limite excedido no TTS") {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
        timerId = setTimeout(() => reject(new Error(msgErro)), ms);
    });
    return Promise.race([promessa, timeoutPromise]).finally(() => {
        clearTimeout(timerId);
    });
}

export async function gerarAudioResumo(textoResumo, pastaSaida, nomeArquivoMp3) {
    const destinoFinal = path.join(pastaSaida, nomeArquivoMp3);
    if (fs.existsSync(destinoFinal)) {
        try {
            if (fs.statSync(destinoFinal).size > 1024) {
                return destinoFinal;
            }
        } catch {}
    }

    const textoLimpo = (textoResumo || "")
        .replaceAll("*", "")
        .replaceAll("#", "")
        .replaceAll("`", "")
        .replaceAll("&", " e ")
        .replaceAll("<", " ")
        .replaceAll(">", " ")
        .replaceAll('"', "")
        .replaceAll("'", "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
        .normalize("NFKC")
        .replace(/\s+/g, " ")
        .trim()
        .substring(0, 3200);

    if (!textoLimpo) return null;

    const vozes = ["pt-BR-AntonioNeural", "pt-BR-FranciscaNeural"];
    for (let tent = 0; tent < vozes.length; tent++) {
        const pastaTmpAudio = path.join(
            pastaSaida,
            `tmp_tts_${Date.now()}_${tent}_${Math.random().toString(36).slice(2, 6)}`
        );
        try {
            fs.mkdirSync(pastaTmpAudio, { recursive: true });
            const audioFilePath = await executarComTimeout(
                (async () => {
                    const tts = new MsEdgeTTS();
                    await tts.setMetadata(vozes[tent], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
                    const res = await tts.toFile(pastaTmpAudio, textoLimpo);
                    return res?.audioFilePath;
                })(),
                18000,
                `Timeout de 18s ao sintetizar voz ${vozes[tent]}`
            );
            if (audioFilePath && fs.existsSync(audioFilePath) && fs.statSync(audioFilePath).size > 512) {
                fs.copyFileSync(audioFilePath, destinoFinal);
                return destinoFinal;
            }
        } catch (e) {
            console.error(`Aviso TTS (${vozes[tent]}):`, e.message);
        } finally {
            try {
                fs.rmSync(pastaTmpAudio, { recursive: true, force: true });
            } catch {}
        }
    }

    if (process.platform === "win32") {
        const wavTmp = path.join(pastaSaida, `tmp_sapi_${Date.now()}.wav`);
        const txtTmp = path.join(pastaSaida, `tmp_sapi_${Date.now()}.txt`);
        try {
            fs.writeFileSync(txtTmp, textoLimpo, "utf-8");
            const psScript = [
                "Add-Type -AssemblyName System.Speech;",
                "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;",
                `$t = [System.IO.File]::ReadAllText('${txtTmp.replace(/'/g, "''")}', [System.Text.Encoding]::UTF8);`,
                `$s.SetOutputToWaveFile('${wavTmp.replace(/'/g, "''")}');`,
                "$s.Speak($t);",
                "$s.Dispose();",
            ].join(" ");
            execFileSync("powershell.exe", ["-NoProfile", "-Command", psScript], { timeout: 60000 });
            if (fs.existsSync(wavTmp) && fs.statSync(wavTmp).size > 1024) {
                execFileSync("ffmpeg", ["-y", "-i", wavTmp, "-codec:a", "libmp3lame", "-qscale:a", "4", destinoFinal], {
                    timeout: 45000,
                    stdio: "ignore",
                });
                if (fs.existsSync(destinoFinal) && fs.statSync(destinoFinal).size > 512) {
                    return destinoFinal;
                }
            }
        } catch (errFallback) {
            console.error("Aviso: fallback de áudio local falhou:", errFallback.message);
        } finally {
            for (const tmp of [wavTmp, txtTmp]) {
                try {
                    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
                } catch {}
            }
        }
    }
    return null;
}

function organizarParagrafos(texto) {
    const frases = (texto || "")
        .split(/(?<=[.!?])\s+/)
        .map((f) => f.trim())
        .filter(Boolean);
    if (frases.length <= 4) return (texto || "").trim();
    const paragrafos = [];
    for (let i = 0; i < frases.length; i += 4) {
        paragrafos.push(frases.slice(i, i + 4).join(" "));
    }
    return paragrafos.join("\n\n");
}

function construirFallbackInteligente(item) {
    const tema = item.titulo || "Conceito Fundamental";
    const contextoBase =
        item.contexto ||
        `Estudo técnico e prático sobre ${tema}, essencial para a construção de soluções estruturadas e eficientes.`;

    const resumo = [
        `Esta aula aborda de forma estruturada os fundamentos e a aplicação prática de ${tema}. ${contextoBase} O domínio desse conceito permite desenvolver raciocínio sólido, organizar processos com clareza e implementar soluções confiáveis no ambiente corporativo.`,
        "",
        "Tópicos Principais:",
        `- Fundamentos de ${tema}: Compreensão técnica do conceito e de seu papel estratégico na solução.`,
        `- Funcionamento Prático: Estruturação passo a passo para aplicação sem ambiguidades.`,
        `- Qualidade e Eficiência: Adoção de boas práticas para tornar a execução limpa, auditável e escalável.`,
    ].join("\n");

    const resumoDetalhado = {
        objetivoAprendizagem: `Compreender a estrutura de ${tema} e aplicá-la na prática com eficiência e padronização.`,
        introducao: `O estudo de ${tema} constitui um pilar essencial para profissionais que buscam excelência técnica e previsibilidade operacional. ${contextoBase}\n\nCompreender como esse mecanismo opera na prática permite padronizar entregas, eliminar retrabalho e garantir que cada etapa cumpra seu propósito com alto impacto.`,
        conceitosChave: [
            `Definição Técnica de ${tema}: Mecanismo estruturado utilizado para organizar processos e tratar informações de forma padronizada.`,
            `Fluxo Operacional: Sequência lógica e determinística que assegura consistência do início ao fim da execução.`,
            `Modularização e Reutilização: Divisão inteligente em blocos claros que facilitam a revisão e manutenção.`,
            `Escalabilidade Corporativa: Capacidade de sustentar demandas crescentes sem perda de qualidade ou controle.`,
        ],
        exemplosPraticos: [
            {
                titulo: `Estruturação Prática de ${tema}`,
                descricao: `1. Mapear os dados ou requisitos de entrada necessários.\n2. Configurar a estrutura principal de ${tema} com critérios claros de validação.\n3. Executar o fluxo e aferir se o resultado entregue cumpre o padrão esperado.`,
                aplicacao: `Rotinas operacionais, projetos técnicos e fluxos corporativos que exigem confiabilidade.`,
            },
            {
                titulo: `Padronização e Redução de Retrabalho`,
                descricao: `Ao documentar e encapsular a lógica central usando ${tema}, toda a equipe passa a seguir o mesmo padrão de qualidade, reduzindo falhas humanas.`,
                aplicacao: `Equipes multidisciplinares que precisam escalar entregas mantendo governança.`,
            },
        ],
        dicasEBoasPraticas: [
            `Adote nomenclaturas claras e autoexplicativas ao estruturar ${tema}.`,
            `Mantenha cada etapa focada em uma única responsabilidade bem delimitada.`,
            `Valide sempre os dados de entrada antes de iniciar o processamento principal.`,
        ],
        errosComuns: [
            `Iniciar a implementação sem definir claramente os critérios de entrada e saída.`,
            `Misturar múltiplas regras desconexas no mesmo bloco dificultando a manutenção.`,
            `Ignorar testes com casos extremos antes de colocar a solução em produção.`,
        ],
        checklistPratico: [
            `Mapeei claramente o objetivo e os insumos antes de aplicar ${tema}`,
            `Estruturei o fluxo seguindo as boas práticas apresentadas nesta aula`,
            `Validei o resultado final contra os erros comuns listados na matriz`,
        ],
        conclusao: `O domínio consistente de ${tema} eleva a maturidade técnica do profissional e garante entregas mais rápidas, seguras e alinhadas aos objetivos da organização.`,
    };

    const slides = {
        tituloCapa: tema,
        subtituloCapa: contextoBase,
        slides: [
            {
                titulo: `1. Visão Executiva: ${tema}`,
                explicacao: contextoBase,
                pontos: [
                    `Papel estratégico de ${tema} na rotina profissional`,
                    "Redução de falhas operacionais e ganho imediato de clareza",
                    "Fundamento indispensável para evolução nos próximos módulos",
                ],
            },
            {
                titulo: "2. Como Funciona na Prática",
                explicacao: `A aplicação eficiente de ${tema} segue um encadeamento lógico previsível e auditável.`,
                pontos: [
                    "Identificação precisa dos insumos e parâmetros iniciais",
                    "Processamento estruturado seguindo regras claras de negócio",
                    "Validação objetiva do resultado entregue",
                ],
            },
            {
                titulo: "3. Boas Práticas & Próximos Passos",
                explicacao: `Consolidar ${tema} com disciplina técnica diferencia entregas amadoras de soluções corporativas.`,
                pontos: [
                    "Padronização que facilita colaboração entre áreas",
                    "Prevenção proativa das armadilhas mais recorrentes",
                    "Aplicação imediata no seu fluxo de trabalho atual",
                ],
            },
        ],
    };

    const quiz = {
        enunciado: `Qual é o principal ganho prático ao aplicar corretamente ${tema} em um ambiente profissional?`,
        alternativaA: `Estruturar o fluxo de trabalho com clareza, garantindo previsibilidade, reutilização e menor índice de retrabalho.`,
        alternativaB: "Eliminar a necessidade de validar dados de entrada ou acompanhar indicadores de qualidade.",
        alternativaC: "Substituir completamente o planejamento técnico por tentativas manuais sem padrão.",
        alternativaD: "Restringir a colaboração da equipe impedindo qualquer revisão futura do processo.",
        respostaCorreta: 1,
    };

    const documentacaoTecnica = {
        especificacaoCompleta: `Esta documentação oficial consolida as especificações e diretrizes operacionais sobre ${tema}. ${contextoBase}\n\nEm cenários corporativos, a adoção rigorosa de ${tema} assegura rastreabilidade, facilita a integração entre profissionais do time e reduz drasticamente o tempo gasto na resolução de incidentes.`,
        arquiteturaEFluxo: `Fluxo recomendado: Recepção e validação dos parâmetros iniciais -> Aplicação das regras centrais de ${tema} -> Verificação de integridade e entrega do resultado consolidado.`,
        regrasESintaxe: [
            `Clareza de Escopo: Toda implementação de ${tema} deve declarar explicitamente sua finalidade e limites.`,
            `Determinismo: Entradas idênticas devem produzir resultados consistentes e auditáveis.`,
            `Isolamento de Responsabilidade: Evite acoplamento excessivo entre etapas independentes.`,
            `Validação Preventiva: Trate exceções e entradas incompletas logo no início do fluxo.`,
        ],
        guiaPassoAPasso: [
            `Levantar os requisitos e confirmar quais variáveis são impactadas por ${tema}.`,
            `Estruturar o modelo base respeitando os padrões adotados pela organização.`,
            `Executar um teste controlado validando cada saída intermediária.`,
            `Documentar os aprendizados e liberar para uso recorrente da equipe.`,
        ],
        perguntasFrequentes: [
            {
                pergunta: `Em qual momento do projeto devo aplicar ${tema}?`,
                resposta: `Sempre que houver necessidade de padronizar uma rotina crítica, evitar retrabalho manual ou garantir previsibilidade nas entregas da equipe.`,
            },
            {
                pergunta: `Qual é a falha mais comum ao iniciar com ${tema}?`,
                resposta: `Pular a etapa de definição dos critérios de entrada, o que gera ajustes corretivos desnecessários nas fases seguintes.`,
            },
            {
                pergunta: `Como medir se ${tema} foi bem implementado?`,
                resposta: `Pela clareza de leitura por outro membro da equipe, pela ausência de retrabalho e pela facilidade de manutenção futura.`,
            },
        ],
        glossario: [
            `${tema}: Estrutura técnica central abordada neste módulo para organização e execução eficiente.`,
            `Fluxo Determinístico: Processo cuja sequência de etapas produz resultados previsíveis e confiáveis.`,
            `Governança Técnica: Conjunto de boas práticas que garantem qualidade e padronização contínua.`,
        ],
    };

    return {
        transcricaoFormatada: organizarParagrafos(item.transcricao),
        resumo,
        resumoDetalhado,
        documentacaoTecnica,
        slides,
        quiz,
    };
}

function formatarTopicosSlidesTexto(dadosSlides) {
    if (!dadosSlides || !Array.isArray(dadosSlides.slides)) return "";
    return dadosSlides.slides
        .map((s, idx) => {
            const pts = (s.pontos || []).map((p) => `  • ${p}`).join("\n");
            return `${idx + 1}. ${s.titulo || "Slide"}\n${pts}`;
        })
        .join("\n\n");
}

export function slugificarNome(texto, maxPalavras = 8) {
    return (
        String(texto || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, maxPalavras)
            .join("_") || "material"
    );
}

function extrairItensDeEntrada(entrada) {
    const ext = path.extname(entrada).toLowerCase();
    if (ext === ".json") {
        const bruto = JSON.parse(fs.readFileSync(entrada, "utf-8"));

        if (Array.isArray(bruto.shorts) && bruto.shorts.length > 0) {
            const sourceVideoPadrao = bruto.source_video_url || "";
            const tituloCursoPadrao = bruto.source_video_title || "curso_remixe";
            return bruto.shorts.map((s, idx) => {
                let dadosShort = {};
                if (s.transcript_json && fs.existsSync(s.transcript_json)) {
                    try {
                        dadosShort = JSON.parse(fs.readFileSync(s.transcript_json, "utf-8"));
                    } catch {}
                } else if (s.clip_url) {
                    const jsonIrmao = s.clip_url.replace(/\.mp4$/i, ".json");
                    if (fs.existsSync(jsonIrmao)) {
                        try {
                            dadosShort = JSON.parse(fs.readFileSync(jsonIrmao, "utf-8"));
                        } catch {}
                    }
                }

                const transcricao =
                    dadosShort.full_text ||
                    (dadosShort.segments || []).map((seg) => seg.text.trim()).join(" ") ||
                    s.hook_sentence ||
                    s.title;

                return {
                    index: idx + 1,
                    recursoId: s.recursoId || null,
                    titulo: s.title || dadosShort.title || `Aula ${idx + 1}`,
                    tituloCurso: dadosShort.source_video_title || tituloCursoPadrao,
                    clipUrl: s.clip_url || dadosShort.clip_path || "",
                    urlVideoOriginal: dadosShort.source_video_path || sourceVideoPadrao || "",
                    tempoInicio: dadosShort.start_time ?? s.start_time ?? 0,
                    tempoFim: dadosShort.end_time ?? s.end_time ?? 0,
                    hook: s.hook_sentence || dadosShort.hook_sentence || "",
                    contexto: s.virality_reason || dadosShort.virality_reason || "",
                    transcricao,
                };
            });
        }

        if (bruto.full_text || bruto.clip_path) {
            const transcricao =
                bruto.full_text ||
                (bruto.segments || []).map((seg) => seg.text.trim()).join(" ") ||
                bruto.title ||
                "Aula REMIXE";
            return [
                {
                    index: 1,
                    recursoId: bruto.recursoId || null,
                    titulo: bruto.title || "Aula 1",
                    tituloCurso: bruto.source_video_title || "curso_remixe",
                    clipUrl: bruto.clip_path || "",
                    urlVideoOriginal: bruto.source_video_path || "",
                    tempoInicio: bruto.start_time ?? 0,
                    tempoFim: bruto.end_time ?? 0,
                    hook: bruto.hook_sentence || "",
                    contexto: bruto.virality_reason || "",
                    transcricao,
                },
            ];
        }
    }

    return null;
}

function construirPromptExecutivoAula(item) {
    const payloadPrompt = [
        {
            index: item.index,
            titulo: item.titulo,
            curso: item.tituloCurso,
            gancho: item.hook,
            contexto: item.contexto,
            transcricao: (item.transcricao || "").substring(0, 10000),
        },
    ];

    return `Você é um Autor Executivo de E-books Corporativos e Designer Instrucional Sênior da plataforma REMIXE.
Abaixo está a transcrição de uma aula corporativa. Sua missão é produzir um PACOTE MULTIMODAL DE EXCELÊNCIA (nível apostila executiva, documentação oficial, deck 16:9 e avaliação).

REGRAS CRÍTICAS DE REDAÇÃO:
1. PROIBIDO COPIAR FALAS COLOQUIAIS OU USAR 1ª PESSOA: Jamais escreva "Neste vídeo", "galera", "pessoal", "eu vou mostrar". Reescreva tudo em 3ª pessoa com linguagem clara, elegante, prática e profissional.
2. PROFUNDIDADE REAL: Extraia todos os conceitos técnicos, números, passos, ferramentas, exemplos e relações de causa e efeito ensinados na aula.

Retorne ESTRITAMENTE um objeto JSON válido com a chave "aulas" contendo um array com 1 elemento possuindo:
- "index": ${item.index}
- "resumo": Resumo executivo em 2 parágrafos densos e claros, seguido de quebra de linha com "Tópicos Principais:" e 4 tópicos conceituais iniciados por hífen (-), sem asteriscos (*)
- "resumoDetalhado": Objeto completo para o E-book / Apostila Executiva em PDF contendo OBRIGATORIAMENTE:
  - "objetivoAprendizagem": 1 frase clara descrevendo a competência prática que o colaborador dominará nesta aula
  - "introducao": 2 a 3 parágrafos didáticos contextualizando o tema, por que ele importa e como funciona na prática
  - "conceitosChave": Array com 4 conceitos estruturados SEMPRE no formato "Nome do Conceito: Explicação clara, rica e objetiva"
  - "exemplosPraticos": Array com 2 casos práticos reais (incluindo código, fórmula, diálogo ou roteiro estruturado quando aplicável), cada um com:
    - "titulo": Nome claro do caso prático
    - "descricao": Passo a passo ou bloco técnico detalhado (use quebras de linha \\n para estruturar etapas ou código)
    - "aplicacao": Onde isso gera resultado concreto na empresa
  - "dicasEBoasPraticas": Array com 3 recomendações práticas de alto impacto
  - "errosComuns": Array com 3 erros ou armadilhas frequentes que devem ser evitados sobre este tema
  - "checklistPratico": Array com 4 ações práticas curtas de verificação para o colaborador aplicar imediatamente no trabalho
  - "conclusao": Parágrafo final de síntese executiva
- "slides": Objeto para o Deck de Apresentação 16:9 contendo:
  - "tituloCapa": Título impactante da aula
  - "subtituloCapa": Subtítulo executivo da competência desenvolvida
  - "slides": Array com 6 slides completos (1. Contextualização & Objetivo, 2. Conceitos Essenciais, 3. Arquitetura / Como Funciona, 4. Caso Prático Passo a Passo, 5. Boas Práticas vs. Erros Comuns, 6. Checklist & Síntese Executiva), cada um com:
    - "titulo": Título do slide
    - "explicacao": Síntese clara em 2 frases
    - "pontos": Array com 3 tópicos objetivos e ricos
- "quiz": Questão desafiadora e prática sobre a aula:
  - "enunciado": Pergunta clara sobre situação prática ou conceito central da aula
  - "alternativaA": Opção A
  - "alternativaB": Opção B
  - "alternativaC": Opção C
  - "alternativaD": Opção D
  - "respostaCorreta": Inteiro de 1 a 4
- "documentacaoTecnica": Objeto com o Manual Oficial de Consulta em PDF contendo:
  - "especificacaoCompleta": 2 a 3 parágrafos técnicos detalhando funcionamento, regras e fundamentos do tema
  - "arquiteturaEFluxo": 1 parágrafo descrevendo o fluxo operacional ponta a ponta (Entrada -> Processamento -> Resultado)
  - "regrasESintaxe": Array com 4 diretrizes no formato "Nome da Regra: Especificação técnica completa"
  - "guiaPassoAPasso": Array com 4 etapas práticas numeradas de implementação
  - "perguntasFrequentes": Array com 3 dúvidas reais contendo "pergunta" e "resposta"
  - "glossario": Array com 4 termos técnicos no formato "Termo: Definição clara e precisa".

AULA:
${JSON.stringify(payloadPrompt)}`;
}

async function main() {
    const entrada = process.argv[2];
    const saidaJson = process.argv[3];
    const pastaSaida = path.dirname(saidaJson);

    if (!fs.existsSync(pastaSaida)) {
        fs.mkdirSync(pastaSaida, { recursive: true });
    }

    let itens = extrairItensDeEntrada(entrada);

    if (!itens) {
        let textoExtraido = "";
        let tituloBase = path.basename(entrada, path.extname(entrada));
        if (entrada.toLowerCase().endsWith(".pdf")) {
            const pdfData = await extrairTextoPDF(entrada);
            textoExtraido = pdfData.texto || "";
            if (textoExtraido.replace(/\[Página \d+\]/g, "").trim().length < 300) {
                console.log("[PROGRESSO_IA] 1/1 | PDF visual/escaneado detectado — lendo via IA multimodal...");
                const textoOcrIa = await extrairTextoPdfViaGeminiMultimodal(entrada, tituloBase);
                if (textoOcrIa) {
                    textoExtraido = textoOcrIa;
                }
            }
            const modulosPdf = await segmentarDocumentoPdfEmModulos(
                tituloBase,
                pdfData.paginas,
                textoExtraido,
                pastaSaida
            );
            itens = modulosPdf.map((mod) => ({
                index: mod.index,
                recursoId: null,
                titulo: mod.titulo,
                tituloCurso: tituloBase,
                clipUrl: entrada,
                urlVideoOriginal: "",
                tempoInicio: 0,
                tempoFim: 0,
                hook: "",
                contexto: "",
                transcricao: mod.conteudo || `Conteúdo educacional: ${mod.titulo}`,
            }));
        } else if (entrada.toLowerCase().endsWith(".pptx")) {
            textoExtraido = await extrairTextoPPTX(entrada);
            itens = [
                {
                    index: 1,
                    recursoId: null,
                    titulo: tituloBase,
                    tituloCurso: tituloBase,
                    clipUrl: entrada,
                    urlVideoOriginal: "",
                    tempoInicio: 0,
                    tempoFim: 0,
                    hook: "",
                    contexto: "",
                    transcricao: textoExtraido || `Conteúdo educacional: ${tituloBase}`,
                },
            ];
        } else {
            textoExtraido = `Conteúdo da aula ${tituloBase}`;
            itens = [
                {
                    index: 1,
                    recursoId: null,
                    titulo: tituloBase,
                    tituloCurso: tituloBase,
                    clipUrl: entrada,
                    urlVideoOriginal: "",
                    tempoInicio: 0,
                    tempoFim: 0,
                    hook: "",
                    contexto: "",
                    transcricao: textoExtraido,
                },
            ];
        }
    }

    // Processamento paralelo controlado (até 3 módulos simultâneos com Round-Robin nas chaves!)
    const mapaIA = new Map();
    const CONCORRENCIA_IA = Math.min(3, Math.max(1, itens.length));
    let concluidosIa = 0;

    for (let ini = 0; ini < itens.length; ini += CONCORRENCIA_IA) {
        const fatia = itens.slice(ini, ini + CONCORRENCIA_IA);
        await Promise.all(
            fatia.map(async (it) => {
                console.log(`[PROGRESSO_IA] ${Math.min(itens.length, concluidosIa + 1)}/${itens.length} | ${it.titulo || "Módulo"}`);
                try {
                    const promptAula = construirPromptExecutivoAula(it);
                    const respostaIA = await chamarMotorIaNativo(promptAula, pastaSaida);
                    const listaAulasIA = Array.isArray(respostaIA?.aulas) ? respostaIA.aulas : [];
                    for (const a of listaAulasIA) {
                        if (a && a.index != null) {
                            mapaIA.set(Number(a.index), a);
                        } else if (a) {
                            mapaIA.set(Number(it.index), a);
                        }
                    }
                } catch (e) {
                    console.error(`Aviso IA no módulo ${it.index}:`, e.message);
                } finally {
                    concluidosIa += 1;
                }
            })
        );
    }

    const pastaApresentacoes = path.join(pastaSaida, "apresentacoes");
    const pastaResumos = path.join(pastaSaida, "resumos");
    const pastaDocumentacoes = path.join(pastaSaida, "documentacoes");
    const pastaAudios = path.join(pastaSaida, "audios");

    for (const dir of [pastaApresentacoes, pastaResumos, pastaDocumentacoes, pastaAudios]) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    const resultadosShorts = [];

    for (const item of itens) {
        console.log(`[PROGRESSO_MATERIAIS] ${item.index}/${itens.length} | ${item.titulo || "Módulo"}`);
        const fallback = construirFallbackInteligente(item);
        const dadosIA = mapaIA.get(item.index) || fallback;

        const transcricaoFinal = organizarParagrafos(item.transcricao);
        const resumoFinal = dadosIA.resumo || fallback.resumo;
        const resumoDetalhadoFinal =
            dadosIA.resumoDetalhado && dadosIA.resumoDetalhado.introducao
                ? { ...fallback.resumoDetalhado, ...dadosIA.resumoDetalhado }
                : fallback.resumoDetalhado;
        const documentacaoFinal =
            dadosIA.documentacaoTecnica && dadosIA.documentacaoTecnica.especificacaoCompleta
                ? { ...fallback.documentacaoTecnica, ...dadosIA.documentacaoTecnica }
                : fallback.documentacaoTecnica;
        const slidesFinal = dadosIA.slides && Array.isArray(dadosIA.slides.slides) ? dadosIA.slides : fallback.slides;
        const quizFinal = dadosIA.quiz && dadosIA.quiz.enunciado ? dadosIA.quiz : fallback.quiz;
        const topicosSlides = formatarTopicosSlidesTexto(slidesFinal);

        const nomeAulaSlug = slugificarNome(item.titulo, 8);
        const nomeCursoSlug = slugificarNome(item.tituloCurso || item.titulo, 8);
        const nomeBase = `${nomeAulaSlug}-${nomeCursoSlug}`;

        const caminhoPdfApresentacao = path.join(pastaApresentacoes, `apresentacao-${nomeBase}.pdf`);
        const caminhoPdfResumo = path.join(pastaResumos, `resumo-${nomeBase}.pdf`);
        const caminhoPdfDocumentacao = path.join(pastaDocumentacoes, `documentacao-${nomeBase}.pdf`);
        const nomeAudio = `audio-${nomeBase}.mp3`;

        await Promise.all([
            gerarDocumentacaoPDF(documentacaoFinal, resumoDetalhadoFinal, item, caminhoPdfDocumentacao),
            gerarResumoPDF(resumoDetalhadoFinal, item, caminhoPdfResumo),
            gerarSlidesPDF(slidesFinal, caminhoPdfApresentacao),
        ]);
        const caminhoAudio = await gerarAudioResumo(resumoFinal, pastaAudios, nomeAudio);

        resultadosShorts.push({
            index: item.index,
            recursoId: item.recursoId,
            titulo: item.titulo,
            clipUrl: item.clipUrl,
            urlVideoOriginal: item.urlVideoOriginal,
            tempoInicio: item.tempoInicio,
            tempoFim: item.tempoFim,
            transcricao: transcricaoFinal,
            resumo: resumoFinal,
            topicosSlides,
            pdfTranscricao: caminhoPdfDocumentacao,
            pdfResumo: caminhoPdfResumo,
            slides: caminhoPdfApresentacao,
            audioResumo: caminhoAudio,
            quiz: {
                enunciado: quizFinal.enunciado,
                alternativaA: quizFinal.alternativaA,
                alternativaB: quizFinal.alternativaB,
                alternativaC: quizFinal.alternativaC,
                alternativaD: quizFinal.alternativaD,
                respostaCorreta: Number(quizFinal.respostaCorreta) || 1,
            },
        });
    }

    const primeiro = resultadosShorts[0] || {};
    const resultadoFinal = {
        shorts: resultadosShorts,
        transcricao: primeiro.transcricao || "",
        resumo: primeiro.resumo || "",
        topicosSlides: primeiro.topicosSlides || "",
        pdfTranscricao: primeiro.pdfTranscricao || "",
        pdfResumo: primeiro.pdfResumo || "",
        slides: primeiro.slides || "",
        audioResumo: primeiro.audioResumo || "",
        quiz: primeiro.quiz || null,
    };

    fs.writeFileSync(saidaJson, JSON.stringify(resultadoFinal, null, 2), "utf-8");
    console.log(`Materiais executivos gerados com sucesso para ${resultadosShorts.length} aula(s):`, saidaJson);
}

if (process.argv[2] && process.argv[3]) {
    main().catch((err) => {
        console.error("Erro fatal em gerar_materiais.js:", err);
        process.exit(1);
    });
}
