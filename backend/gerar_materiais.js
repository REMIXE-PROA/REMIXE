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

// Paleta 60/30/10 REMIXE (Azul 60%, Roxo 30%, Cinza 10%)
const CORES_PDF = {
    azulNoturno: "#0A192F",
    azulCorporativo: "#1E3A8A",
    azulDigital: "#3B82F6",
    violetaEletrico: "#8B5CF6",
    roxoClaro: "#A78BFA",
    roxoProfundo: "#5B21B6",
    fundoRoxoSuave: "#F5F3FF",
    bordaRoxoSuave: "#DDD6FE",
    prataPlatina: "#E2E8F0",
    cinzaAco: "#94A3B8",
    chumbo: "#475569",
    fundoNeutro: "#F8FAFC",
    textoCorpo: "#1E293B",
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

function criarMarcaDaguaPaginaA4() {
    return (currentPage, pageSize) => {
        const elementos = [
            {
                canvas: [
                    {
                        type: "rect",
                        x: 0,
                        y: 0,
                        w: pageSize.width * 0.65,
                        h: 4,
                        color: CORES_PDF.azulCorporativo,
                    },
                    {
                        type: "rect",
                        x: pageSize.width * 0.65,
                        y: 0,
                        w: pageSize.width * 0.35,
                        h: 4,
                        color: CORES_PDF.violetaEletrico,
                    },
                ],
            },
        ];
        if (LOGO_DATA_URL) {
            elementos.push({
                image: LOGO_DATA_URL,
                width: 24,
                opacity: 0.28,
                absolutePosition: { x: pageSize.width - 72, y: 18 },
            });
        }
        return elementos;
    };
}

function criarRodapePadraoA4(rotuloDocumento) {
    return (currentPage, pageCount) => {
        const esquerda = LOGO_DATA_URL
            ? {
                  columns: [
                      {
                          image: LOGO_DATA_URL,
                          width: 14,
                          opacity: 0.65,
                          margin: [0, 0, 6, 0],
                      },
                      {
                          text: `REMIXE • ${rotuloDocumento}`,
                          fontSize: 8.5,
                          color: CORES_PDF.chumbo,
                          margin: [0, 2, 0, 0],
                      },
                  ],
                  margin: [48, 14, 0, 0],
              }
            : {
                  text: `REMIXE • ${rotuloDocumento}`,
                  fontSize: 8.5,
                  color: CORES_PDF.chumbo,
                  margin: [48, 16, 0, 0],
              };

        return {
            columns: [
                esquerda,
                {
                    text: `Página ${currentPage} de ${pageCount}`,
                    fontSize: 8.5,
                    color: CORES_PDF.cinzaAco,
                    alignment: "right",
                    margin: [0, 16, 48, 0],
                },
            ],
        };
    };
}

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

export function chamarGeminiViaPython(promptTexto, pastaTemp) {
    const idUnico = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const arqPrompt = path.join(pastaTemp, `prompt_${idUnico}.txt`);
    const arqResposta = path.join(pastaTemp, `resp_${idUnico}.json`);
    fs.writeFileSync(arqPrompt, promptTexto, "utf-8");
    try {
        const codigoPy = [
            "import sys",
            "from pathlib import Path",
            "from shorts_generator.local.llm import call_gemini_llm",
            "texto = Path(sys.argv[1]).read_text(encoding='utf-8')",
            "resp = call_gemini_llm(texto)",
            "Path(sys.argv[2]).write_text(resp, encoding='utf-8')"
        ].join("; ");

        execFileSync(PYTHON_EXE, ["-c", codigoPy, arqPrompt, arqResposta], {
            cwd: PYTHON_DIR,
            encoding: "utf-8",
            timeout: 180000,
            maxBuffer: 20 * 1024 * 1024
        });

        let limpo = fs.readFileSync(arqResposta, "utf-8").trim();
        limpo = limpo.replace(/^```json/i, "").replace(/^```/i, "").replace(/```$/i, "").trim();
        const ini = limpo.indexOf("{");
        const fim = limpo.lastIndexOf("}");
        if (ini !== -1 && fim !== -1) {
            limpo = limpo.substring(ini, fim + 1);
        }
        return JSON.parse(limpo);
    } finally {
        for (const f of [arqPrompt, arqResposta]) {
            if (fs.existsSync(f)) {
                try { fs.unlinkSync(f); } catch {}
            }
        }
    }
}

export async function extrairTextoPDF(caminhoDoArquivo) {
    const bufferArquivo = await fs.promises.readFile(caminhoDoArquivo);
    const uint8 = new Uint8Array(bufferArquivo);
    const { text } = await extractText(uint8);
    if (Array.isArray(text)) {
        return text.join("\n");
    }
    return String(text || "");
}

export async function extrairTextoPPTX(caminhoDoArquivo) {
    const documento = await Officeparser.parseOffice(caminhoDoArquivo);
    let textoFormatado = await documento.to("text");
    return String(textoFormatado.value || "").trim();
}

/**
 * Gera PDF de Documentação Técnica & Manual de Consulta Completo da Aula
 * com Identidade Visual REMIXE (para o aluno consultar sempre que tiver dúvidas).
 */
export async function gerarDocumentacaoPDF(dadosDoc, dadosResumo, item, caminhoDestino) {
    const tituloAula = (`${item.index}. ${item.titulo || "Aula"}`).normalize("NFKC");
    const nomeCurso = (item.tituloCurso || "Curso REMIXE").normalize("NFKC");

    const especificacao = (
        dadosDoc?.especificacaoCompleta ||
        dadosResumo?.introducao ||
        ""
    ).normalize("NFKC").trim();

    const regras = Array.isArray(dadosDoc?.regrasESintaxe) && dadosDoc.regrasESintaxe.length > 0
        ? dadosDoc.regrasESintaxe
        : (dadosResumo?.conceitosChave || []);

    const passoAPasso = Array.isArray(dadosDoc?.guiaPassoAPasso) && dadosDoc.guiaPassoAPasso.length > 0
        ? dadosDoc.guiaPassoAPasso
        : (dadosResumo?.dicasEBoasPraticas || []);

    const faqs = Array.isArray(dadosDoc?.perguntasFrequentes) ? dadosDoc.perguntasFrequentes : [];
    const glossario = Array.isArray(dadosDoc?.glossario) ? dadosDoc.glossario : [];

    const content = [
        {
            text: "DOCUMENTAÇÃO TÉCNICA & MANUAL DE CONSULTA • REMIXE",
            fontSize: 10,
            bold: true,
            color: CORES_PDF.violetaEletrico,
            margin: [0, 0, 0, 4]
        },
        {
            text: tituloAula,
            fontSize: 22,
            bold: true,
            color: CORES_PDF.azulNoturno,
            margin: [0, 0, 0, 4]
        },
        {
            text: `Curso: ${nomeCurso}`,
            fontSize: 11,
            color: CORES_PDF.chumbo,
            margin: [0, 0, 0, 12]
        },
        {
            canvas: [
                {
                    type: "line",
                    x1: 0,
                    y1: 0,
                    x2: 330,
                    y2: 0,
                    lineWidth: 2.5,
                    lineColor: CORES_PDF.azulCorporativo
                },
                {
                    type: "line",
                    x1: 330,
                    y1: 0,
                    x2: 499,
                    y2: 0,
                    lineWidth: 2.5,
                    lineColor: CORES_PDF.violetaEletrico
                }
            ],
            margin: [0, 0, 0, 18]
        },
        {
            text: "1. Especificação Técnica e Funcionamento Detalhado",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 0, 0, 8]
        },
        {
            text: especificacao,
            fontSize: 11.5,
            color: CORES_PDF.textoCorpo,
            lineHeight: 1.48,
            margin: [0, 0, 0, 18]
        }
    ];

    if (regras.length > 0) {
        content.push({
            text: "2. Regras, Estrutura e Referência Técnica",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 10]
        });

        content.push({
            ul: regras.map(r => ({
                text: String(r).normalize("NFKC"),
                fontSize: 11.5,
                color: CORES_PDF.chumbo,
                lineHeight: 1.42,
                margin: [0, 0, 0, 8]
            })),
            margin: [8, 0, 0, 16]
        });
    }

    if (passoAPasso.length > 0) {
        content.push({
            text: "3. Guia Passo a Passo de Implementação e Uso",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 10]
        });

        content.push({
            ol: passoAPasso.map(p => ({
                text: String(p).normalize("NFKC").replace(/^\d+\.\s*/, ""),
                fontSize: 11.5,
                color: CORES_PDF.textoCorpo,
                lineHeight: 1.42,
                margin: [0, 0, 0, 8]
            })),
            margin: [8, 0, 0, 16]
        });
    }

    if (faqs.length > 0) {
        content.push({
            text: "4. Resolução de Dúvidas Frequentes (Guia de Consulta)",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 10]
        });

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
                                        text: `• ${perg}`,
                                        fontSize: 11.5,
                                        bold: true,
                                        color: CORES_PDF.roxoProfundo,
                                        margin: [0, 0, 0, 5]
                                    },
                                    {
                                        text: resp,
                                        fontSize: 11,
                                        color: CORES_PDF.textoCorpo,
                                        lineHeight: 1.42
                                    }
                                ],
                                fillColor: CORES_PDF.fundoRoxoSuave,
                                margin: [12, 10, 12, 10]
                            }
                        ]
                    ]
                },
                layout: {
                    hLineWidth: () => 0.5,
                    vLineWidth: (i) => (i === 0 ? 3 : 0.5),
                    hLineColor: () => CORES_PDF.bordaRoxoSuave,
                    vLineColor: (i) => (i === 0 ? CORES_PDF.violetaEletrico : CORES_PDF.bordaRoxoSuave)
                },
                margin: [0, 0, 0, 10]
            });
        });
    }

    if (glossario.length > 0) {
        content.push({
            text: "5. Glossário de Termos Técnicos da Aula",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 6, 0, 10]
        });

        content.push({
            ul: glossario.map(g => ({
                text: String(g).normalize("NFKC"),
                fontSize: 11,
                color: CORES_PDF.chumbo,
                lineHeight: 1.4,
                margin: [0, 0, 0, 6]
            })),
            margin: [8, 0, 0, 10]
        });
    }

    const docDefinition = {
        pageSize: "A4",
        pageMargins: [48, 48, 48, 54],
        background: criarMarcaDaguaPaginaA4(),
        footer: criarRodapePadraoA4("Documentação Técnica e Manual de Consulta da Aula"),
        content
    };
    await pdfmake.createPdf(docDefinition).write(caminhoDestino);
}

/**
 * Gera PDF de Resumo Aprofundado com Identidade Visual REMIXE,
 * rico em informações, conceitos detalhados e exemplos práticos de aplicação.
 */
export async function gerarResumoPDF(dadosResumo, item, caminhoDestino) {
    const tituloAula = (`${item.index}. ${item.titulo || "Aula"}`).normalize("NFKC");
    const nomeCurso = (item.tituloCurso || "Curso REMIXE").normalize("NFKC");

    const introducao = (dadosResumo.introducao || dadosResumo.resumo || "").normalize("NFKC").trim();
    const conceitos = Array.isArray(dadosResumo.conceitosChave) ? dadosResumo.conceitosChave : [];
    const exemplos = Array.isArray(dadosResumo.exemplosPraticos) ? dadosResumo.exemplosPraticos : [];
    const boasPraticas = Array.isArray(dadosResumo.dicasEBoasPraticas) ? dadosResumo.dicasEBoasPraticas : [];
    const conclusao = (dadosResumo.conclusao || "").normalize("NFKC").trim();

    const content = [
        {
            text: "RESUMO APROFUNDADO & GUIA PRÁTICO • REMIXE",
            fontSize: 10,
            bold: true,
            color: CORES_PDF.violetaEletrico,
            margin: [0, 0, 0, 4]
        },
        {
            text: tituloAula,
            fontSize: 22,
            bold: true,
            color: CORES_PDF.azulNoturno,
            margin: [0, 0, 0, 4]
        },
        {
            text: `Curso: ${nomeCurso}`,
            fontSize: 11,
            color: CORES_PDF.chumbo,
            margin: [0, 0, 0, 12]
        },
        {
            canvas: [
                {
                    type: "line",
                    x1: 0,
                    y1: 0,
                    x2: 330,
                    y2: 0,
                    lineWidth: 2.5,
                    lineColor: CORES_PDF.azulCorporativo
                },
                {
                    type: "line",
                    x1: 330,
                    y1: 0,
                    x2: 499,
                    y2: 0,
                    lineWidth: 2.5,
                    lineColor: CORES_PDF.violetaEletrico
                }
            ],
            margin: [0, 0, 0, 18]
        },
        {
            text: "1. Visão Geral e Contextualização Aprofundada",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 0, 0, 8]
        },
        {
            text: introducao,
            fontSize: 11.5,
            color: CORES_PDF.textoCorpo,
            lineHeight: 1.48,
            margin: [0, 0, 0, 18]
        }
    ];

    if (conceitos.length > 0) {
        content.push({
            text: "2. Conceitos-Chave e Funcionamento Técnico",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 10]
        });

        content.push({
            ul: conceitos.map(c => ({
                text: String(c).normalize("NFKC"),
                fontSize: 11.5,
                color: CORES_PDF.chumbo,
                lineHeight: 1.42,
                margin: [0, 0, 0, 8]
            })),
            margin: [8, 0, 0, 16]
        });
    }

    if (exemplos.length > 0) {
        content.push({
            text: "3. Exemplos Práticos de Aplicação",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 10]
        });

        exemplos.forEach((ex, i) => {
            const tituloEx = (ex.titulo || `Exemplo Prático ${i + 1}`).normalize("NFKC");
            const descEx = (ex.descricao || ex.exemplo || String(ex)).normalize("NFKC");
            const aplicacaoEx = (ex.aplicacao || "").normalize("NFKC");

            const stackCard = [
                {
                    text: `• ${tituloEx}`,
                    fontSize: 12,
                    bold: true,
                    color: CORES_PDF.roxoProfundo,
                    margin: [0, 0, 0, 6]
                },
                {
                    text: descEx,
                    fontSize: 11,
                    color: CORES_PDF.textoCorpo,
                    lineHeight: 1.42,
                    margin: [0, 0, 0, aplicacaoEx ? 6 : 0]
                }
            ];

            if (aplicacaoEx) {
                stackCard.push({
                    text: `Como aplicar na prática: ${aplicacaoEx}`,
                    fontSize: 10.5,
                    italics: true,
                    color: CORES_PDF.azulCorporativo
                });
            }

            content.push({
                table: {
                    widths: ["*"],
                    body: [[{ stack: stackCard, fillColor: CORES_PDF.fundoRoxoSuave, margin: [12, 10, 12, 10] }]]
                },
                layout: {
                    hLineWidth: () => 0.5,
                    vLineWidth: (idx) => (idx === 0 ? 3 : 0.5),
                    hLineColor: () => CORES_PDF.bordaRoxoSuave,
                    vLineColor: (idx) => (idx === 0 ? CORES_PDF.violetaEletrico : CORES_PDF.bordaRoxoSuave)
                },
                margin: [0, 0, 0, 12]
            });
        });
    }

    if (boasPraticas.length > 0) {
        content.push({
            text: "4. Boas Práticas, Dicas e Pontos de Atenção",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 6, 0, 10]
        });

        content.push({
            ul: boasPraticas.map(bp => ({
                text: String(bp).normalize("NFKC"),
                fontSize: 11.5,
                color: CORES_PDF.chumbo,
                lineHeight: 1.42,
                margin: [0, 0, 0, 8]
            })),
            margin: [8, 0, 0, 16]
        });
    }

    if (conclusao) {
        content.push({
            text: "5. Síntese e Consolidação do Aprendizado",
            fontSize: 14,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 4, 0, 8]
        });

        content.push({
            text: conclusao,
            fontSize: 11.5,
            color: CORES_PDF.textoCorpo,
            lineHeight: 1.45
        });
    }

    const docDefinition = {
        pageSize: "A4",
        pageMargins: [48, 48, 48, 54],
        background: criarMarcaDaguaPaginaA4(),
        footer: criarRodapePadraoA4("Material Didático de Revisão e Aplicação Prática"),
        content
    };

    await pdfmake.createPdf(docDefinition).write(caminhoDestino);
}

export async function gerarSlidesPDF(dadosApresentacao, caminhoDestino) {
    const tituloCapa = (dadosApresentacao.tituloCapa || "Apresentação da Aula").normalize("NFKC");
    const subtituloCapa = (dadosApresentacao.subtituloCapa || "Material Didático Completo • REMIXE").normalize("NFKC");
    const slides = Array.isArray(dadosApresentacao.slides) ? dadosApresentacao.slides : [];

    const content = [
        {
            text: "AULA COMPLETA • REMIXE",
            fontSize: 12,
            bold: true,
            color: CORES_PDF.violetaEletrico,
            alignment: "center",
            margin: [0, 85, 0, 14]
        },
        {
            text: tituloCapa,
            fontSize: 30,
            bold: true,
            color: CORES_PDF.azulNoturno,
            alignment: "center",
            margin: [20, 0, 20, 14]
        },
        {
            text: subtituloCapa,
            fontSize: 15,
            color: CORES_PDF.chumbo,
            alignment: "center",
            margin: [40, 0, 40, 0]
        }
    ];

    slides.forEach((item, idx) => {
        const tituloSlide = (item.titulo || `Tópico ${idx + 1}`).normalize("NFKC");
        const explicacaoSlide = (item.explicacao || "").normalize("NFKC").trim();
        const pontos = (item.pontos || []).map(p => String(p).normalize("NFKC"));

        content.push({
            text: `SLIDE ${idx + 1} DE ${slides.length}  •  ${tituloCapa.toUpperCase()}`,
            fontSize: 9,
            bold: true,
            color: CORES_PDF.violetaEletrico,
            pageBreak: "before",
            margin: [0, 4, 0, 8]
        });

        content.push({
            text: tituloSlide,
            fontSize: 22,
            bold: true,
            color: CORES_PDF.azulCorporativo,
            margin: [0, 0, 0, explicacaoSlide ? 12 : 20]
        });

        if (explicacaoSlide) {
            content.push({
                text: explicacaoSlide,
                fontSize: 13.5,
                color: CORES_PDF.textoCorpo,
                lineHeight: 1.4,
                margin: [0, 0, 0, 16]
            });
        }

        if (pontos.length > 0) {
            content.push({
                ul: pontos.map(p => ({
                    text: p,
                    fontSize: 13.5,
                    color: CORES_PDF.chumbo,
                    lineHeight: 1.38,
                    margin: [0, 0, 0, 10]
                })),
                margin: [12, 0, 12, 0]
            });
        }
    });

    const docDefinition = {
        pageSize: { width: 842, height: 474 },
        pageMargins: [52, 42, 52, 46],
        background: (currentPage, pageSize) => {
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
                    width: 26,
                    opacity: 0.32,
                    absolutePosition: { x: pageSize.width - 78, y: 20 },
                });
            }
            return elementos;
        },
        footer: (currentPage, pageCount) => {
            const esquerda = LOGO_DATA_URL
                ? {
                      columns: [
                          {
                              image: LOGO_DATA_URL,
                              width: 14,
                              opacity: 0.65,
                              margin: [0, 0, 6, 0],
                          },
                          {
                              text: "REMIXE • Apresentação Multimodal",
                              fontSize: 8.5,
                              color: CORES_PDF.chumbo,
                              margin: [0, 2, 0, 0],
                          },
                      ],
                      margin: [52, 12, 0, 0],
                  }
                : {
                      text: "REMIXE • Apresentação Multimodal",
                      fontSize: 8.5,
                      color: CORES_PDF.chumbo,
                      margin: [52, 14, 0, 0],
                  };
            return {
                columns: [
                    esquerda,
                    {
                        text: `Página ${currentPage} de ${pageCount}`,
                        fontSize: 8.5,
                        color: CORES_PDF.cinzaAco,
                        alignment: "right",
                        margin: [0, 14, 52, 0],
                    },
                ],
            };
        },
        content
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
        .substring(0, 3000);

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

    // Fallback offline nativo do Windows (System.Speech + ffmpeg) caso a rede do Edge TTS oscile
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
                "$s.Dispose();"
            ].join(" ");
            execFileSync("powershell.exe", ["-NoProfile", "-Command", psScript], { timeout: 60000 });
            if (fs.existsSync(wavTmp) && fs.statSync(wavTmp).size > 1024) {
                execFileSync("ffmpeg", ["-y", "-i", wavTmp, "-codec:a", "libmp3lame", "-qscale:a", "4", destinoFinal], {
                    timeout: 45000,
                    stdio: "ignore"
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
        .map(f => f.trim())
        .filter(Boolean);
    if (frases.length <= 4) return (texto || "").trim();
    const paragrafos = [];
    for (let i = 0; i < frases.length; i += 4) {
        paragrafos.push(frases.slice(i, i + 4).join(" "));
    }
    return paragrafos.join("\n\n");
}

function limparFalaPrimeiraPessoa(frase) {
    return String(frase || "")
        .replace(/^(neste vídeo,?\s*|bom,?\s*pessoal,?\s*|galera,?\s*|agora que sabemos[^,]*,\s*|o nosso primeiro conceito[^é]*é\s*)/i, "")
        .replace(/\b(eu vou te explicar|vamos abordar|a gente chama de|você pode colocar|vai por mim)\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim();
}

function construirFallbackInteligente(item) {
    const tema = item.titulo || "Conceito Fundamental";
    const contextoBase =
        item.contexto ||
        `Estudo técnico e prático sobre ${tema}, essencial para a construção de soluções estruturadas e eficientes.`;

    const resumo = [
        `Esta aula aborda de forma estruturada os fundamentos e a aplicação prática de ${tema}. ${contextoBase} O domínio desse conceito permite desenvolver raciocínio lógico sólido, organizar instruções com clareza e implementar soluções reutilizáveis e de fácil manutenção.`,
        "",
        "Tópicos Principais:",
        `- Fundamentos de ${tema}: Compreensão técnica do conceito e de seu papel na arquitetura da solução.`,
        `- Funcionamento Prático: Estruturação lógica passo a passo para aplicação sem ambiguidades.`,
        `- Organização e Eficiência: Uso de boas práticas para tornar a implementação limpa, legível e escalável.`
    ].join("\n");

    const resumoDetalhado = {
        introducao: `O estudo de ${tema} constitui um pilar essencial para a construção de algoritmos e sistemas bem estruturados. ${contextoBase}\n\nCompreender como esse mecanismo opera na prática permite automatizar processos, evitar repetições desnecessárias de código e garantir que cada instrução cumpra seu propósito com precisão e previsibilidade.`,
        conceitosChave: [
            `Definição Técnica de ${tema}: Mecanismo estruturado utilizado para organizar a lógica e processar informações de forma padronizada.`,
            `Automação e Fluxo de Execução: Capacidade de controlar e executar tarefas de maneira sistemática e previsível.`,
            `Modularização e Reutilização: Organização da lógica em blocos claros que facilitam a leitura e a manutenção do projeto.`,
            `Escalabilidade na Prática: Aplicação direta do conceito para resolver problemas reais com menor esforço e maior confiabilidade.`
        ],
        exemplosPraticos: [
            {
                titulo: `Exemplo 1: Implementação Estruturada de ${tema}`,
                descricao: `1. Identificar o problema ou conjunto de dados que precisa ser processado.\n2. Definir a estrutura de ${tema} com parâmetros claros e condição de execução bem delimitada.\n3. Executar o bloco lógico validando a saída gerada para cada entrada.`,
                aplicacao: `Utilizado no desenvolvimento de rotinas automatizadas, processamento de listas de dados e organização modular de sistemas.`
            },
            {
                titulo: `Exemplo 2: Reutilização e Otimização de Lógica`,
                descricao: `Em vez de duplicar instruções manualmente ao longo do programa, encapsula-se a regra de negócio utilizando ${tema}, permitindo acioná-la sempre que necessário com diferentes parâmetros.`,
                aplicacao: `Sistemas corporativos e aplicações web que exigem código limpo, padronizado e fácil de atualizar.`
            }
        ],
        dicasEBoasPraticas: [
            `Utilize sempre nomes claros e descritivos ao estruturar ${tema} para facilitar a leitura do código.`,
            `Garanta que cada bloco lógico tenha uma responsabilidade única e bem definida.`,
            `Valide condições de parada e entradas de dados antes da execução para evitar comportamentos inesperados.`
        ],
        conclusao: `O domínio de ${tema} consolida a base técnica necessária para desenvolver softwares organizados, eficientes e preparados para cenários reais de mercado.`
    };

    const slides = {
        tituloCapa: tema,
        subtituloCapa: contextoBase,
        slides: [
            {
                titulo: `1. Fundamentos de ${tema}`,
                explicacao: contextoBase,
                pontos: [
                    `Papel essencial de ${tema} na construção de soluções lógicas`,
                    "Eliminação de retrabalho e organização estruturada do código",
                    "Base indispensável para projetos de qualquer porte"
                ]
            },
            {
                titulo: "2. Funcionamento Passo a Passo",
                explicacao: `A aplicação de ${tema} segue uma sequência lógica clara que garante previsibilidade na execução.`,
                pontos: [
                    "Definição clara dos dados de entrada e critérios de execução",
                    "Processamento estruturado das instruções passo a passo",
                    "Retorno ou apresentação padronizada do resultado obtido"
                ]
            },
            {
                titulo: "3. Aplicação Prática e Boas Práticas",
                explicacao: `Implementar ${tema} seguindo boas práticas eleva a qualidade e a manutenibilidade do sistema.`,
                pontos: [
                    "Código mais limpo, legível e fácil de dar manutenção",
                    "Reutilização inteligente de blocos lógicos em diferentes partes do sistema",
                    "Prevenção de erros por meio de estruturas bem delimitadas"
                ]
            }
        ]
    };

    const quiz = {
        enunciado: `Qual é o principal benefício técnico de utilizar ${tema} no desenvolvimento de programas?`,
        alternativaA: `Organizar a lógica de forma estruturada, permitindo automatizar processos e reutilizar código com eficiência.`,
        alternativaB: "Desativar a verificação de tipos e remover todas as variáveis da memória principal.",
        alternativaC: "Substituir o fluxo de execução por arquivos estáticos sem processamento lógico.",
        alternativaD: "Impedir que o programa receba parâmetros ou execute instruções sequenciais.",
        respostaCorreta: 1
    };

    const documentacaoTecnica = {
        especificacaoCompleta: `Esta documentação técnica serve como guia completo de referência sobre ${tema}. ${contextoBase}\n\nQuando utilizado em sistemas de software, ${tema} garante que o fluxo de informações e regras de negócio siga padrões bem definidos, facilitando o diagnóstico de problemas, a leitura do código por outros desenvolvedores e a evolução contínua da aplicação.`,
        regrasESintaxe: [
            `Regra de Definição: Toda estrutura de ${tema} deve ser declarada de forma explícita e sem ambiguidades antes de seu uso.`,
            `Ordem de Execução: O processamento ocorre de maneira sequencial e determinística conforme os parâmetros informados.`,
            `Escopo e Organização: Mantenha os dados e instruções agrupados de acordo com sua responsabilidade lógica.`,
            `Validação de Entrada e Saída: Certifique-se de que os valores manipulados respeitem os tipos esperados pelo sistema.`
        ],
        guiaPassoAPasso: [
            `Analisar o requisito do problema e identificar quais dados serão manipulados por ${tema}.`,
            `Declarar a estrutura inicial seguindo a convenção de nomenclatura clara da linguagem.`,
            `Implementar a sequência lógica de processamento verificando cada condição necessária.`,
            `Testar o funcionamento com casos reais e validar se o resultado retornado atende ao objetivo.`
        ],
        perguntasFrequentes: [
            {
                pergunta: `Quando devo utilizar ${tema} em um projeto real?`,
                resposta: `Sempre que for necessário organizar instruções de forma estruturada, evitar repetição manual de tarefas ou garantir que o sistema tome decisões previsíveis com base nos dados recebidos.`
            },
            {
                pergunta: `Qual é o erro mais comum ao começar a aplicar ${tema}?`,
                resposta: `O erro mais comum é tentar escrever o código diretamente sem antes planejar a sequência lógica dos passos ou esquecer de validar os valores de entrada.`
            },
            {
                pergunta: `Como saber se a implementação de ${tema} está bem estruturada?`,
                resposta: `Uma implementação bem estruturada é aquela fácil de ler, onde cada etapa cumpre uma função clara e pode ser reutilizada ou ajustada sem quebrar o restante do programa.`
            }
        ],
        glossario: [
            `${tema}: Conceito central da aula voltado à organização e execução estruturada da lógica do programa.`,
            `Fluxo de Execução: Ordem exata em que as instruções são processadas pelo computador.`,
            `Manutenibilidade: Facilidade com que um código pode ser compreendido, corrigido ou evoluído.`
        ]
    };

    return {
        transcricaoFormatada: organizarParagrafos(item.transcricao),
        resumo,
        resumoDetalhado,
        documentacaoTecnica,
        slides,
        quiz
    };
}

function formatarTopicosSlidesTexto(dadosSlides) {
    if (!dadosSlides || !Array.isArray(dadosSlides.slides)) return "";
    return dadosSlides.slides
        .map((s, idx) => {
            const pts = (s.pontos || []).map(p => `  • ${p}`).join("\n");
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
                    (dadosShort.segments || []).map(seg => seg.text.trim()).join(" ") ||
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
                    transcricao
                };
            });
        }

        if (bruto.full_text || bruto.clip_path) {
            const transcricao =
                bruto.full_text ||
                (bruto.segments || []).map(seg => seg.text.trim()).join(" ") ||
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
                    transcricao
                }
            ];
        }
    }

    return null;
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
            textoExtraido = await extrairTextoPDF(entrada);
        } else if (entrada.toLowerCase().endsWith(".pptx")) {
            textoExtraido = await extrairTextoPPTX(entrada);
        } else {
            textoExtraido = `Conteúdo da aula ${tituloBase}`;
        }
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
                transcricao: textoExtraido || `Conteúdo educacional: ${tituloBase}`
            }
        ];
    }

    // Chama o Gemini aula por aula (1 por vez) para garantir máxima qualidade sem timeout
    const mapaIA = new Map();
    const TAMANHO_LOTE = 1;

    for (let ini = 0; ini < itens.length; ini += TAMANHO_LOTE) {
        const lote = itens.slice(ini, ini + TAMANHO_LOTE);
        console.log(`[PROGRESSO_IA] ${ini + 1}/${itens.length} | ${lote[0]?.titulo || "Módulo"}`);
        try {
            const payloadPrompt = lote.map(it => ({
                index: it.index,
                titulo: it.titulo,
                curso: it.tituloCurso,
                gancho: it.hook,
                contexto: it.contexto,
                transcricao: (it.transcricao || "").substring(0, 2800)
            }));

            const promptLote = `Você é um autor de livros didáticos e professor especialista da plataforma corporativa REMIXE.
Abaixo está a transcrição de uma videoaula. Sua missão é criar o MATERIAL DE RESUMO E APOIO DIDÁTICO sobre o assunto ensinado.

REGRAS CRÍTICAS DE REDAÇÃO:
1. PROIBIDO COPIAR A TRANSCRIÇÃO OU USAR FALAS EM PRIMEIRA PESSOA: NUNCA escreva frases como "Neste vídeo eu vou te explicar", "galera", "como vimos aqui" e NUNCA pegue frases literais da fala do vídeo para colocar como tópicos!
2. SÍNTESE E REESCRITA DIDÁTICA: Transforme o que foi falado em um texto técnico-didático impessoal, claro, estruturado e enriquecedor (estilo apostila/documentação de referência).
3. TÓPICOS CONCEITUAIS REAIS: Cada tópico deve ser um conceito estruturado (ex: "Definição de Algoritmo: Sequência finita e lógica de passos para resolver um problema"), e não uma fala solta do locutor.

Retorne ESTRITAMENTE um objeto JSON válido com a chave "aulas" contendo um array onde cada elemento possui:
- "index": Número inteiro correspondente ao index da aula
- "resumo": Resumo didático em 2 parágrafos (reescrito com suas próprias palavras em 3ª pessoa, apoiando 100% os conceitos ensinados no vídeo sem copiar a fala literal), seguido de quebra de linha com "Tópicos Principais:" e 3 a 4 tópicos conceituais em hífens (-), sem asteriscos (*)
- "resumoDetalhado": Objeto completo para o PDF de Resumo da aula contendo OBRIGATORIAMENTE:
  - "introducao": 2 parágrafos didáticos e enriquecedores explicando em profundidade o conceito central da aula, sua definição técnica e sua utilidade prática (reescrito em estilo de apostila, sem copiar a transcrição)
  - "conceitosChave": Array com 4 conceitos estruturados no formato "Nome do Conceito: Explicação clara e objetiva do funcionamento" (NUNCA use falas do vídeo!)
  - "exemplosPraticos": Array OBRIGATÓRIO com 2 exemplos práticos de aplicação real do tema da aula, onde cada exemplo é um objeto com:
    - "titulo": Nome claro do exemplo prático (ex: "Exemplo 1: Algoritmo de Autenticação de Usuário", "Exemplo 2: Declaração e Manipulação de Variáveis em JavaScript")
    - "descricao": Explicação passo a passo do exemplo (incluindo código ou lógica estruturada)
    - "aplicacao": Onde e como esse conceito é aplicado em projetos reais
  - "dicasEBoasPraticas": Array com 3 boas práticas técnicas e recomendações importantes sobre o tema
  - "conclusao": Parágrafo final sintetizando o aprendizado essencial da aula
- "slides": Objeto para a Apresentação completa da aula contendo:
  - "tituloCapa": Título da aula
  - "subtituloCapa": Subtítulo descritivo do que o aluno dominará nesta aula
  - "slides": Array com 5 slides completos cobrindo todo o assunto da aula (1. Fundamentos e Conceito, 2. Como Funciona Passo a Passo, 3. Exemplo Prático Detalhado, 4. Regras Técnicas e Estrutura, 5. Boas Práticas e Aplicação Real), onde CADA slide tem:
    - "titulo": Título do slide
    - "explicacao": Parágrafo explicativo didático (2 frases completas)
    - "pontos": Array com 3 tópicos conceituais detalhados
- "quiz": Uma questão de múltipla escolha específica sobre o que foi ensinado NAQUELA aula, com:
  - "enunciado": Pergunta objetiva sobre o conteúdo específico da aula
  - "alternativaA": Texto da opção A
  - "alternativaB": Texto da opção B
  - "alternativaC": Texto da opção C
  - "alternativaD": Texto da opção D
  - "respostaCorreta": Número inteiro de 1 a 4 indicando a alternativa correta
- "documentacaoTecnica": Objeto com o Manual de Consulta e Documentação Técnica oficial da aula contendo:
  - "especificacaoCompleta": 2 parágrafos técnicos detalhando em profundidade o funcionamento, arquitetura lógica e regras do tema ensinado na aula (em 3ª pessoa, estilo documentação técnica oficial)
  - "regrasESintaxe": Array com 4 regras técnicas, sintaxes ou especificações detalhadas sobre o assunto da aula
  - "guiaPassoAPasso": Array com 4 passos práticos e detalhados ensinando como implementar e utilizar esse conceito do zero
  - "perguntasFrequentes": Array com 3 dúvidas reais e específicas sobre o tema desta aula, onde cada item tem "pergunta" e "resposta" técnica esclarecedora
  - "glossario": Array com 4 termos técnicos da aula no formato "Termo: Definição técnica clara e completa".

AULA:
${JSON.stringify(payloadPrompt)}`;

            const respostaIA = chamarGeminiViaPython(promptLote, pastaSaida);
            const listaAulasIA = Array.isArray(respostaIA?.aulas) ? respostaIA.aulas : [];
            for (const a of listaAulasIA) {
                if (a && a.index != null) {
                    mapaIA.set(Number(a.index), a);
                }
            }
        } catch (e) {
            console.error(`Aviso no lote ${ini + 1}:`, e.message);
        }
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
                ? dadosIA.resumoDetalhado
                : fallback.resumoDetalhado;
        const documentacaoFinal =
            dadosIA.documentacaoTecnica && dadosIA.documentacaoTecnica.especificacaoCompleta
                ? dadosIA.documentacaoTecnica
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

        await gerarDocumentacaoPDF(
            documentacaoFinal,
            resumoDetalhadoFinal,
            item,
            caminhoPdfDocumentacao
        );
        await gerarResumoPDF(
            resumoDetalhadoFinal,
            item,
            caminhoPdfResumo
        );
        await gerarSlidesPDF(slidesFinal, caminhoPdfApresentacao);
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
                respostaCorreta: Number(quizFinal.respostaCorreta) || 1
            }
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
        quiz: primeiro.quiz || null
    };

    fs.writeFileSync(saidaJson, JSON.stringify(resultadoFinal, null, 2), "utf-8");
    console.log(`Materiais gerados com sucesso para ${resultadosShorts.length} aula(s):`, saidaJson);
}

if (process.argv[2] && process.argv[3]) {
    main().catch(err => {
        console.error("Erro fatal em gerar_materiais.js:", err);
        process.exit(1);
    });
}
