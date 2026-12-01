import { useState, useEffect, useCallback, useRef } from "react";
import Styles from "./css/quiz.module.css";
import { pluralizar } from "../utils/certificadosApi";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO } from "../utils/apiConfig";

const LETRAS = {
    1: "A",
    2: "B",
    3: "C",
    4: "D"
};

const RECURSOS_REVISAO = [
    { aba: "original", label: "Assistir Vídeo da Aula" },
    { aba: "organizacao", label: "Consultar Apresentação (PDF)" },
    { aba: "revisao", label: "Estudar Resumo (PDF / Áudio)" },
    { aba: "documentacao", label: "Ler Documentação (PDF)" },
    { aba: "tutor", label: "Revisar com Tutor IA" }
];

function Quiz({
    cursoId,
    recursoId,
    tituloAula,
    bloqueado,
    modoPraticaLivre = false,
    tentativasMax = 3,
    errosConsecutivos = 0,
    notaAtualCurso = null,
    notaMinimaCurso = 70,
    exigeNotaMinima = false,
    totalTentativasCurso = 0,
    pendenteMediaCurso = false,
    perguntasVistas = [],
    aoRegistrarPergunta,
    aoAcertarQuiz,
    aoErrarQuiz,
    aoIrParaRecurso,
    jaConcluida,
    temProximaAula,
    aoIrParaProximaAula,
    aoReportarErro
}) {
    const estaBloqueado = !modoPraticaLivre && Boolean(bloqueado);
    const [comando, setComando] = useState("Gerando uma pergunta inédita sobre esta aula...");
    const [alternativas, setAlternativas] = useState({
        1: "",
        2: "",
        3: "",
        4: ""
    });
    const [slotCorreto, setSlotCorreto] = useState(1);
    const [explicacao, setExplicacao] = useState("");
    const [selecionada, setSelecionada] = useState(null);
    const [carregando, setCarregando] = useState(() => !estaBloqueado);
    const [respondeuNestaSessao, setRespondeuNestaSessao] = useState(false);

    const perguntasVistasRef = useRef(perguntasVistas);
    const aoRegistrarPerguntaRef = useRef(aoRegistrarPergunta);
    const tituloAulaRef = useRef(tituloAula);

    useEffect(() => {
        perguntasVistasRef.current = perguntasVistas;
        aoRegistrarPerguntaRef.current = aoRegistrarPergunta;
        tituloAulaRef.current = tituloAula;
    }, [perguntasVistas, aoRegistrarPergunta, tituloAula]);

    const carregarNovaQuestao = useCallback(async (signal) => {
        setCarregando(true);
        setSelecionada(null);
        setRespondeuNestaSessao(false);
        setExplicacao("");
        const novoSlot = Math.floor(Math.random() * 4) + 1;
        setSlotCorreto(novoSlot);
        setComando("Gerando uma pergunta inédita sobre esta aula...");

        try {
            const resposta = await fetch(`${URL_BACKEND}/quiz`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal,
                body: JSON.stringify({
                    recursoId: recursoId || null,
                    cursoId: cursoId || null,
                    numero: novoSlot,
                    evitar: perguntasVistasRef.current || []
                })
            });
            const objeto = await resposta.json();
            if (signal?.aborted) return;

            if (!resposta.ok) {
                setComando(objeto.erro || "Erro ao gerar questão.");
                return;
            }

            const comandoFinal = objeto.comando || `Questão sobre ${tituloAulaRef.current || "a aula"}`;
            setComando(comandoFinal);
            setAlternativas({
                1: objeto.alternativa1 || "Alternativa A",
                2: objeto.alternativa2 || "Alternativa B",
                3: objeto.alternativa3 || "Alternativa C",
                4: objeto.alternativa4 || "Alternativa D"
            });
            if (objeto.respostaCorreta) {
                setSlotCorreto(Number(objeto.respostaCorreta));
            }
            setExplicacao(objeto.explicacao || "");

            if (typeof aoRegistrarPerguntaRef.current === "function") {
                aoRegistrarPerguntaRef.current(comandoFinal);
            }
        } catch (erro) {
            if (erro?.name === "AbortError") return;
            console.error("Erro na requisição do quiz:", erro);
            setComando(MENSAGEM_ERRO_CONEXAO);
        } finally {
            if (!signal?.aborted) {
                setCarregando(false);
            }
        }
    }, [recursoId, cursoId]);

    useEffect(() => {
        if (estaBloqueado) {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => {
            carregarNovaQuestao(controller.signal);
        }, 40);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [recursoId, cursoId, estaBloqueado, carregarNovaQuestao]);

    const classeAlternativa = (num) => {
        if (carregando) return `${Styles.alternativas} ${Styles.alternativaDesabilitada}`;
        if (selecionada === null) return Styles.alternativas;
        if (num === slotCorreto) return `${Styles.alternativas} ${Styles.certo}`;
        return `${Styles.alternativas} ${Styles.errado}`;
    };

    const responder = (num) => {
        if (carregando || selecionada !== null || estaBloqueado) return;
        setSelecionada(num);
        setRespondeuNestaSessao(true);

        if (modoPraticaLivre) return;

        if (num === slotCorreto) {
            if (typeof aoAcertarQuiz === "function") {
                aoAcertarQuiz();
            }
        } else {
            if (typeof aoErrarQuiz === "function") {
                aoErrarQuiz();
            }
        }
    };

    const renderBotoesRevisao = () => (
        <div className={Styles.bloqueioBotoes}>
            {RECURSOS_REVISAO.map((recurso) => (
                <button
                    key={recurso.aba}
                    type="button"
                    className={Styles.btnRecurso}
                    onClick={() => aoIrParaRecurso && aoIrParaRecurso(recurso.aba)}
                >
                    {recurso.label}
                </button>
            ))}
        </div>
    );

    const acertouAgora = selecionada !== null && selecionada === slotCorreto;
    const errouAgora = selecionada !== null && selecionada !== slotCorreto;
    const bloqueadoAntesDeCarregar = estaBloqueado && !respondeuNestaSessao;

    const limiteTentativas = Math.max(1, Number(tentativasMax) || 3);
    const errosAtuais = Math.max(0, Number(errosConsecutivos) || 0);
    const tentativasRestantes = Math.max(0, limiteTentativas - errosAtuais);
    const travouAposErroAgora = !modoPraticaLivre && errouAgora && (estaBloqueado || tentativasRestantes <= 0);

    // Quando bloqueado antes de abrir a tela (tentou voltar sem revisar nenhum conteúdo), mostra apenas a trava
    if (bloqueadoAntesDeCarregar) {
        return (
            <div className={Styles.fundo}>
                <div className={Styles.bloqueioCard}>
                    <h3 className={Styles.bloqueioTitulo}>
                        Tentativa bloqueada até a revisão do conteúdo
                    </h3>
                    <p className={Styles.bloqueioTexto}>
                        Você atingiu o limite de {pluralizar(limiteTentativas, "tentativa", "tentativas")} nesta aula sem acerto. Para
                        desbloquear novas tentativas sobre este tema, revise com pelo menos um dos recursos abaixo:
                    </p>
                    {renderBotoesRevisao()}
                </div>
            </div>
        );
    }

    return (
        <div className={Styles.fundo}>
            {modoPraticaLivre ? (
                <div className={Styles.quizMetaRow}>
                    <span className={`${Styles.quizMetaPill} ${Styles.quizMetaPillOk}`}>
                        Prática livre (Biblioteca) • não altera nota nem progresso do curso
                    </span>
                </div>
            ) : (
                <div className={Styles.quizMetaRow}>
                    <span className={`${Styles.quizMetaPill} ${tentativasRestantes <= 1 ? Styles.quizMetaPillWarn : ""}`}>
                        Tentativas antes da revisão: {tentativasRestantes} de {limiteTentativas}
                    </span>

                    {(exigeNotaMinima || totalTentativasCurso > 0) && notaAtualCurso !== null && (
                        <span
                            className={`${Styles.quizMetaPill} ${
                                exigeNotaMinima
                                    ? notaAtualCurso >= notaMinimaCurso
                                        ? Styles.quizMetaPillOk
                                        : Styles.quizMetaPillWarn
                                    : ""
                            }`}
                        >
                            Média no curso: {Math.round(notaAtualCurso)}%
                            {exigeNotaMinima ? ` (mín. ${notaMinimaCurso}%)` : ""}
                        </span>
                    )}
                </div>
            )}

            {!modoPraticaLivre && pendenteMediaCurso && (
                <div className={Styles.pendingGradeBanner}>
                    Todas as aulas foram respondidas, mas sua média no curso está em{" "}
                    <strong>{Math.round(notaAtualCurso || 0)}%</strong> (mínimo exigido:{" "}
                    <strong>{notaMinimaCurso}%</strong>). Pratique novas questões para subir sua nota e liberar o certificado.
                </div>
            )}

            {!modoPraticaLivre && jaConcluida && selecionada === null && !pendenteMediaCurso && (
                <div className={Styles.statusBanner}>
                    ✓ Você já concluiu esta aula! Responda a esta nova questão para reforçar o conteúdo.
                </div>
            )}

            <div className={Styles.fundo_quiz}>
                {carregando ? (
                    <div className={Styles.loadingCard} role="status" aria-live="polite">
                        <div className={Styles.loadingTopRow}>
                            <div className={Styles.loadingSpinnerWrap} aria-hidden="true">
                                <span className={Styles.loadingSpinnerOuter} />
                                <span className={Styles.loadingSpinnerInner} />
                            </div>
                            <div className={Styles.loadingTextGroup}>
                                <span className={Styles.loadingPill}>
                                    MOTOR IA REMIXE • FIXAÇÃO ADAPTATIVA
                                </span>
                                <h4 className={Styles.loadingTitle}>
                                    Elaborando questão inédita sobre &ldquo;{tituloAula || "esta aula"}&rdquo;
                                </h4>
                                <p className={Styles.loadingSub}>
                                    Sintetizando os conceitos centrais da aula para montar um desafio prático contextualizado...
                                </p>
                            </div>
                        </div>

                        <div className={Styles.loadingProgressTrack} aria-hidden="true">
                            <div className={Styles.loadingProgressBar} />
                        </div>

                        <div className={Styles.loadingStepsRow} aria-hidden="true">
                            <span className={Styles.loadingStepChip}>1. Mapeando conceitos</span>
                            <span className={Styles.loadingStepChip}>2. Formulando enunciado</span>
                            <span className={Styles.loadingStepChip}>3. Calibrando alternativas</span>
                        </div>
                    </div>
                ) : (
                    <div className={`${Styles.comando} ${Styles.quizReveal}`}>
                        <p className={Styles.comando_texto}>{comando}</p>
                    </div>
                )}

                <div className={Styles.grid_alternativas}>
                    {[1, 2, 3, 4].map((num) => (
                        <div
                            key={num}
                            className={`${classeAlternativa(num)} ${!carregando ? Styles.quizReveal : ""}`}
                            onClick={() => responder(num)}
                        >
                            <div className={Styles.ajuste_texto}>
                                <div className={`${Styles.quadrado} ${carregando ? Styles.quadradoLoading : ""}`}>
                                    {LETRAS[num]}
                                </div>
                                {carregando ? (
                                    <div className={Styles.skeletonLines} aria-hidden="true">
                                        <span
                                            className={Styles.skeletonBar}
                                            style={{ width: num % 2 === 0 ? "78%" : "88%" }}
                                        />
                                        <span
                                            className={Styles.skeletonBarShort}
                                            style={{ width: num % 2 === 0 ? "52%" : "44%" }}
                                        />
                                    </div>
                                ) : (
                                    <p className={Styles.alternativaTexto}>
                                        {alternativas[num]}
                                    </p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {selecionada !== null && (
                    <div
                        className={`${Styles.feedbackBanner} ${
                            acertouAgora ? Styles.feedbackCerto : Styles.feedbackErrado
                        }`}
                    >
                        <span>
                            {modoPraticaLivre
                                ? acertouAgora
                                    ? "Resposta correta! Exercício de revisão concluído (não altera seu progresso nem nota no curso)."
                                    : "Resposta incorreta. A alternativa correta foi destacada em roxo para sua revisão."
                                : acertouAgora
                                ? temProximaAula
                                    ? "Resposta correta! Esta aula foi concluída e a próxima aula foi desbloqueada."
                                    : "Resposta correta! Você concluiu todas as aulas deste curso."
                                : tentativasRestantes > 0
                                ? `Resposta incorreta. Você ainda tem ${pluralizar(tentativasRestantes, "tentativa", "tentativas")} nesta aula antes da revisão obrigatória.`
                                : "Resposta incorreta. A alternativa correta foi destacada em roxo."}
                        </span>
                        {explicacao && <p className={Styles.explicacaoTexto}>{explicacao}</p>}
                    </div>
                )}

                {travouAposErroAgora && (
                    <div className={Styles.bloqueioCard}>
                        <h3 className={Styles.bloqueioTitulo}>
                            Revise o conteúdo para desbloquear novas tentativas
                        </h3>
                        <p className={Styles.bloqueioTexto}>
                            Você atingiu o limite de {pluralizar(limiteTentativas, "erro seguido", "erros seguidos")} nesta aula. Escolha e
                            interaja com um dos outros recursos para liberar novas tentativas:
                        </p>
                        {renderBotoesRevisao()}
                    </div>
                )}

                {!carregando && typeof aoReportarErro === "function" && (
                    <div className={Styles.quizReportRow}>
                        <button
                            type="button"
                            className={Styles.btnReportarQuestao}
                            onClick={() => {
                                const resumoAlternativa =
                                    selecionada !== null
                                        ? ` (Marcada: ${LETRAS[selecionada]} — ${alternativas[selecionada] || ""})`
                                        : "";
                                aoReportarErro(`${comando}${resumoAlternativa}`);
                            }}
                        >
                            ⚑ Reportar questão confusa / erro no gabarito
                        </button>
                    </div>
                )}
            </div>

            {!travouAposErroAgora && !estaBloqueado && (modoPraticaLivre ? (acertouAgora || errouAgora) : (jaConcluida || acertouAgora || errouAgora)) && (
                <div className={Styles.acoesRow}>
                    <button
                        type="button"
                        onClick={() => carregarNovaQuestao()}
                        className={errouAgora ? Styles.btnPrimario : Styles.btnSecundario}
                        disabled={carregando}
                    >
                        {errouAgora ? "Tentar Nova Pergunta →" : "Praticar Nova Questão"}
                    </button>

                    {!modoPraticaLivre && temProximaAula && (jaConcluida || acertouAgora) && (
                        <button
                            type="button"
                            onClick={aoIrParaProximaAula}
                            className={Styles.btnPrimario}
                        >
                            Próxima Aula →
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default Quiz;
