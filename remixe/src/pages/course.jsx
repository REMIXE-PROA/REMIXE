import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import Quiz from "../components/quiz.jsx";
import CertificadoModal from "../components/aluno/CertificadoModal.jsx";
import TutorIaAula from "../components/aluno/TutorIaAula.jsx";
import AvaliarAulaModal from "../components/aluno/AvaliarAulaModal.jsx";
import ReportarErroModal from "../components/aluno/ReportarErroModal.jsx";
import { carregarFeedbacksAlunoCurso } from "../utils/feedbacksApi";
import {
    SlidesTextoFallback,
    ResumoTextoFallback,
    DocumentacaoTextoFallback,
} from "../components/aluno/MaterialTextoAula.jsx";
import Style from "../components/css/course.module.css";
import Header from "../components/header.jsx";
import Footer from "../components/footer.jsx";
import pythonCover from "../assets/Placa-mãe gamer ROG Strix de alta tecnologia iluminada com circuitos integrados.png";
import {
    lerUsuarioLogado,
    avaliarValidadeCurso,
    verificarRequisitoConclusaoCurso,
    usuarioPodeAcessarCurso,
} from "../utils/progressoCurso";
import { pluralizar } from "../utils/certificadosApi";
import {
    obterUidAluno,
    lerAulasFavoritas,
    alternarAulaFavorita,
    lerTodasNotasAulas,
    salvarNotaAula,
    registrarResultadoQuiz,
    registrarConclusaoCursoGamificacao,
} from "../utils/alunoStorage";
import { URL_BACKEND, resolverUrlMidia } from "../utils/apiConfig";

function gerarChavesCurso(idUsuario, idCurso) {
    const uid = idUsuario || "anon";
    return {
        progresso: `remixe_aulas_concluidas_${uid}_${idCurso}`,
        bloqueio: `remixe_quiz_bloqueio_${uid}_${idCurso}`,
        erros: `remixe_quiz_erros_${uid}_${idCurso}`,
        historico: `remixe_quiz_historico_${uid}_${idCurso}`,
        tempoVideo: `remixe_tempo_video_${uid}_${idCurso}`,
    };
}

function extrairEstadoQuizMatricula(mat) {
    const blqDb = {};
    const errDb = {};
    const tempoDb = {};
    const lista = Array.isArray(mat?.progressoAulas) ? mat.progressoAulas : [];
    for (const item of lista) {
        if (!item?.recursoId) continue;
        blqDb[item.recursoId] = Boolean(item.bloqueadoRevisao);
        errDb[item.recursoId] = Math.max(0, Number(item.errosConsecutivos || 0));
        tempoDb[item.recursoId] = Math.max(0, Number(item.tempoVideoSegundos || 0));
    }
    return {
        blqDb,
        errDb,
        tempoDb,
        resumo: {
            matriculaId: mat?.id || null,
            statusMatricula: mat?.status || null,
            totalTentativasQuiz: Math.max(0, Number(mat?.totalTentativasQuiz || 0)),
            totalAcertosQuiz: Math.max(0, Number(mat?.totalAcertosQuiz || 0)),
            notaAtual: Math.max(0, Number(mat?.notaAtual || 0)),
        },
    };
}

function deveIgnorarAtalhoTeclado(evento) {
    if (!evento || evento.ctrlKey || evento.metaKey || evento.altKey) return true;
    if (typeof document !== "undefined" && document.querySelector('[role="dialog"]')) {
        return true;
    }
    const alvo = evento.target || (typeof document !== "undefined" ? document.activeElement : null);
    const tag = alvo?.tagName?.toLowerCase() || "";
    if (tag === "textarea" || tag === "select" || alvo?.isContentEditable) {
        return true;
    }
    if (tag === "input" && alvo.type !== "range") {
        return true;
    }
    return false;
}

function useAtalhosPlayer({ ativo, alternarPlayPause, moverSegundos, alternarTelaCheia, alternarMute }) {
    const acoesRef = useRef({
        alternarPlayPause,
        moverSegundos,
        alternarTelaCheia,
        alternarMute,
    });

    useEffect(() => {
        acoesRef.current = {
            alternarPlayPause,
            moverSegundos,
            alternarTelaCheia,
            alternarMute,
        };
    }, [alternarPlayPause, moverSegundos, alternarTelaCheia, alternarMute]);

    useEffect(() => {
        if (!ativo) return undefined;
        const aoPressionarTecla = (e) => {
            if (deveIgnorarAtalhoTeclado(e)) return;
            const tecla = String(e.key || "").toLowerCase();

            if (e.code === "Space" || e.key === " ") {
                e.preventDefault();
                acoesRef.current.alternarPlayPause?.();
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                acoesRef.current.moverSegundos?.(-5);
            } else if (e.key === "ArrowRight") {
                e.preventDefault();
                acoesRef.current.moverSegundos?.(5);
            } else if (tecla === "f") {
                e.preventDefault();
                acoesRef.current.alternarTelaCheia?.();
            } else if (tecla === "m") {
                e.preventDefault();
                acoesRef.current.alternarMute?.();
            }
        };

        window.addEventListener("keydown", aoPressionarTecla);
        return () => window.removeEventListener("keydown", aoPressionarTecla);
    }, [ativo]);
}

function persistirJsonLocal(chave, valor) {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
    } catch (storageErr) {
        console.warn("Erro ao salvar estado local:", storageErr);
    }
}

function formatarTempo(segundos) {
    const s = Math.max(0, Math.floor(Number(segundos) || 0));
    const min = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(min).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function formatarTextoApoio(texto) {
    if (!texto) return "";
    return String(texto)
        .replace(/^N\s+esta\s+aula/i, "Nesta aula")
        .replace(/\s*Tópicos Principais:\s*/gi, "\n\nTópicos Principais:\n")
        .replace(/(?:^|\s+)-\s+/g, "\n• ")
        .trim();
}

function obterTextoApoioUnificado(rec) {
    if (!rec) return "";
    if (rec.resumoAula) {
        return formatarTextoApoio(rec.resumoAula);
    }
    if (rec.transcricaoCompleta) {
        return rec.transcricaoCompleta.trim();
    }
    if (rec.conteudoTexto) {
        return rec.conteudoTexto
            .replace(/^Gancho:\s*/im, "")
            .replace(/\n*Contexto:\s*/im, "\n\n")
            .trim();
    }
    return "";
}

function obterTextoLegendaAula(rec) {
    if (!rec) return "";
    if (rec.transcricaoCompleta && rec.transcricaoCompleta.trim()) {
        return rec.transcricaoCompleta.trim();
    }
    return obterTextoApoioUnificado(rec);
}

function construirBlocosLegenda(texto, duracaoTotalSeg) {
    const limpo = String(texto || "")
        .replace(/\s+/g, " ")
        .trim();
    if (!limpo) return [];
    const palavras = limpo.split(" ").filter(Boolean);
    if (palavras.length === 0) return [];

    const TAMANHO_BLOCO = 13;
    const blocosTexto = [];
    for (let i = 0; i < palavras.length; i += TAMANHO_BLOCO) {
        blocosTexto.push(palavras.slice(i, i + TAMANHO_BLOCO).join(" "));
    }

    const dur = Math.max(5, Number(duracaoTotalSeg) || 60);
    const totalPalavras = palavras.length;
    let acumuladoSeg = 0;

    return blocosTexto.map((trecho, idx) => {
        const qtd = trecho.split(" ").length;
        const fatia =
            idx === blocosTexto.length - 1
                ? Math.max(1, dur - acumuladoSeg)
                : Math.max(1.5, (qtd / totalPalavras) * dur);
        const ini = acumuladoSeg;
        const fim = Math.min(dur + 1, ini + fatia);
        acumuladoSeg = fim;
        return { ini, fim, texto: trecho };
    });
}

function obterLegendaNoSegundo(blocos, segundoAtual) {
    if (!Array.isArray(blocos) || blocos.length === 0) return "";
    const s = Math.max(0, Number(segundoAtual) || 0);
    const achado = blocos.find((b) => s >= b.ini && s <= b.fim);
    return achado ? achado.texto : blocos[blocos.length - 1]?.texto || "";
}

/**
 * Player customizado que mascara visualmente o vídeo original completo para que
 * o aluno veja apenas o trecho da aula como se fosse um vídeo independente (de 00:00 até a duração do corte),
 * sem duplicar arquivos no disco.
 */
function PlayerRecorteOriginal({
    src,
    tempoIni,
    tempoFim,
    tempoInicial = 0,
    textoLegenda = "",
    salvarProgressoAutomaticamente = true,
    aoAlterarReproducao,
    aoSalvarTempo,
}) {
    const containerRef = useRef(null);
    const videoRef = useRef(null);
    const osdTimerRef = useRef(null);
    const salvarRef = useRef(aoSalvarTempo);

    useEffect(() => {
        salvarRef.current = aoSalvarTempo;
    }, [aoSalvarTempo]);

    const inicio = Math.max(0, Number(tempoIni) || 0);
    const [duracaoTotalArquivo, setDuracaoTotalArquivo] = useState(0);

    const fimEfetivo =
        Number(tempoFim) > inicio
            ? Number(tempoFim)
            : duracaoTotalArquivo > inicio
            ? duracaoTotalArquivo
            : inicio + 60;

    const duracaoClip = Math.max(1, fimEfetivo - inicio);

    const [reproduzindo, setReproduzindo] = useState(false);
    const [tempoRelativo, setTempoRelativo] = useState(0);
    const [finalizado, setFinalizado] = useState(false);
    const [mutado, setMutado] = useState(false);
    const [volume, setVolume] = useState(1);
    const [velocidade, setVelocidade] = useState(1);
    const [legendasAtivas, setLegendasAtivas] = useState(true);
    const [mensagemOsd, setMensagemOsd] = useState("");

    const blocosLegenda = construirBlocosLegenda(textoLegenda, duracaoClip);
    const legendaAtual =
        legendasAtivas && blocosLegenda.length > 0
            ? obterLegendaNoSegundo(blocosLegenda, tempoRelativo)
            : "";

    const mostrarOsd = useCallback((texto, duracaoMs = 950) => {
        setMensagemOsd(texto);
        if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        osdTimerRef.current = setTimeout(() => setMensagemOsd(""), duracaoMs);
    }, []);

    const configUnmountRef = useRef({
        inicio,
        duracaoClip,
        salvarProgressoAutomaticamente,
        ultimoRel: 0,
    });

    useEffect(() => {
        configUnmountRef.current = {
            ...configUnmountRef.current,
            inicio,
            duracaoClip,
            salvarProgressoAutomaticamente,
        };
    }, [inicio, duracaoClip, salvarProgressoAutomaticamente]);

    useEffect(() => {
        const videoEl = videoRef.current;
        return () => {
            if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
            const cfg = configUnmountRef.current;
            if (!cfg.salvarProgressoAutomaticamente) return;
            const relAtual =
                videoEl && Number.isFinite(videoEl.currentTime) && videoEl.currentTime >= cfg.inicio
                    ? Math.max(0, videoEl.currentTime - cfg.inicio)
                    : cfg.ultimoRel;
            if (relAtual > 0.5 && relAtual < cfg.duracaoClip - 1.5) {
                salvarRef.current?.(relAtual, true);
            }
        };
    }, []);

    const aoCarregarMetadados = (e) => {
        const v = e.currentTarget;
        let duracaoClipCalculada = duracaoClip;
        if (v.duration && Number.isFinite(v.duration)) {
            setDuracaoTotalArquivo(v.duration);
            if (!(Number(tempoFim) > inicio) && v.duration > inicio) {
                duracaoClipCalculada = Math.max(1, v.duration - inicio);
            }
        }

        const retomar =
            salvarProgressoAutomaticamente &&
            Number(tempoInicial) > 1 &&
            Number(tempoInicial) < duracaoClipCalculada - 2
                ? Number(tempoInicial)
                : 0;

        v.currentTime = inicio + retomar;
        setTempoRelativo(retomar);
        setReproduzindo(false);
        setFinalizado(false);
        if (retomar > 2) {
            mostrarOsd(`▶ Retomando de ${formatarTempo(retomar)}`, 2200);
        }
    };

    const aoAtualizarTempo = (e) => {
        const v = e.currentTarget;
        if (v.currentTime < inicio - 0.25) {
            v.currentTime = inicio;
        }
        const rel = Math.max(0, v.currentTime - inicio);
        if (v.currentTime >= fimEfetivo) {
            v.pause();
            v.currentTime = fimEfetivo;
            setTempoRelativo(duracaoClip);
            setReproduzindo(false);
            setFinalizado(true);
            if (salvarProgressoAutomaticamente) {
                salvarRef.current?.(0, true);
            }
        } else {
            const limitado = Math.min(duracaoClip, rel);
            configUnmountRef.current.ultimoRel = limitado;
            setTempoRelativo(limitado);
            if (salvarProgressoAutomaticamente) {
                salvarRef.current?.(limitado, false);
            }
        }
    };

    const alternarPlayPause = () => {
        const v = videoRef.current;
        if (!v) return;

        if (v.paused || finalizado || v.currentTime >= fimEfetivo - 0.15) {
            if (v.currentTime >= fimEfetivo - 0.15 || v.currentTime < inicio) {
                v.currentTime = inicio;
                setTempoRelativo(0);
            }
            setFinalizado(false);
            v.play();
            setReproduzindo(true);
            mostrarOsd("▶ Reproduzindo");
        } else {
            v.pause();
            setReproduzindo(false);
            mostrarOsd("⏸ Pausado");
        }
    };

    const moverSegundos = (delta) => {
        const v = videoRef.current;
        if (!v) return;
        const alvoAbsoluto = Math.min(
            Math.max(inicio, v.currentTime + delta),
            Math.max(inicio, fimEfetivo - 0.2)
        );
        v.currentTime = alvoAbsoluto;
        const novoRel = Math.max(0, alvoAbsoluto - inicio);
        configUnmountRef.current.ultimoRel = novoRel;
        setTempoRelativo(novoRel);
        setFinalizado(false);
        if (salvarProgressoAutomaticamente) {
            salvarRef.current?.(novoRel, true);
        }
        mostrarOsd(delta < 0 ? `↺ ${delta}s` : `↻ +${delta}s`);
    };

    const aoArrastarBarra = (e) => {
        const v = videoRef.current;
        const novoRelativo = Number(e.target.value);
        configUnmountRef.current.ultimoRel = novoRelativo;
        setTempoRelativo(novoRelativo);
        setFinalizado(false);
        if (v) {
            v.currentTime = inicio + novoRelativo;
        }
        if (salvarProgressoAutomaticamente) {
            salvarRef.current?.(novoRelativo, true);
        }
    };

    const alternarMute = () => {
        const v = videoRef.current;
        if (!v) return;
        const prox = !mutado;
        v.muted = prox;
        setMutado(prox);
        mostrarOsd(prox ? "🔇 Mudo" : "🔊 Som ativado");
    };

    const alterarVolume = (e) => {
        const v = videoRef.current;
        const novoVol = Number(e.target.value);
        setVolume(novoVol);
        if (v) {
            v.volume = novoVol;
            v.muted = novoVol === 0;
            setMutado(novoVol === 0);
        }
    };

    const alternarVelocidade = () => {
        const opcoes = [1, 1.25, 1.5, 2];
        const prox = opcoes[(opcoes.indexOf(velocidade) + 1) % opcoes.length];
        setVelocidade(prox);
        if (videoRef.current) {
            videoRef.current.playbackRate = prox;
        }
    };

    const alternarTelaCheia = () => {
        const el = containerRef.current;
        if (!el) return;
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
            mostrarOsd("Sair da tela cheia");
        } else if (el.requestFullscreen) {
            el.requestFullscreen().catch(() => {});
            mostrarOsd("⛶ Tela cheia");
        }
    };

    useAtalhosPlayer({
        ativo: true,
        alternarPlayPause,
        moverSegundos,
        alternarTelaCheia,
        alternarMute,
    });

    const percentual = Math.min(100, Math.max(0, (tempoRelativo / duracaoClip) * 100));

    return (
        <div
            ref={containerRef}
            onContextMenu={(e) => e.preventDefault()}
            style={{
                position: "relative",
                width: "100%",
                borderRadius: "16px",
                overflow: "hidden",
                backgroundColor: "#000",
                boxShadow: "0 8px 24px rgba(15, 23, 42, 0.15)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                userSelect: "none"
            }}
        >
            <div
                onClick={alternarPlayPause}
                style={{
                    position: "relative",
                    width: "100%",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                }}
            >
                <video
                    ref={videoRef}
                    src={src}
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={aoCarregarMetadados}
                    onTimeUpdate={aoAtualizarTempo}
                    onPlay={() => {
                        setReproduzindo(true);
                        if (typeof aoAlterarReproducao === "function") aoAlterarReproducao(true);
                    }}
                    onPause={(e) => {
                        setReproduzindo(false);
                        if (typeof aoAlterarReproducao === "function") aoAlterarReproducao(false);
                        if (salvarProgressoAutomaticamente) {
                            const rel = Math.max(0, e.currentTarget.currentTime - inicio);
                            if (rel < duracaoClip - 1.5) {
                                salvarRef.current?.(rel, true);
                            }
                        }
                    }}
                    onEnded={() => {
                        setReproduzindo(false);
                        if (typeof aoAlterarReproducao === "function") aoAlterarReproducao(false);
                        if (salvarProgressoAutomaticamente) {
                            salvarRef.current?.(0, true);
                        }
                    }}
                    style={{
                        width: "100%",
                        aspectRatio: "16 / 9",
                        objectFit: "contain",
                        display: "block",
                        backgroundColor: "#000"
                    }}
                />

            {mensagemOsd && (
                    <div
                        style={{
                            position: "absolute",
                            top: "14px",
                            left: "14px",
                            padding: "6px 12px",
                            borderRadius: "999px",
                            backgroundColor: "rgba(15, 23, 42, 0.85)",
                            border: "1px solid rgba(255,255,255,0.22)",
                            color: "#FFFFFF",
                            fontSize: "0.8rem",
                            fontWeight: "700",
                            pointerEvents: "none",
                        }}
                    >
                        {mensagemOsd}
                    </div>
                )}

                {!reproduzindo && (
                    <div
                        style={{
                            position: "absolute",
                            width: "64px",
                            height: "64px",
                            borderRadius: "50%",
                            backgroundColor: "rgba(139, 92, 246, 0.92)",
                            color: "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "26px",
                            boxShadow: "0 6px 20px rgba(0,0,0,0.45)",
                            transition: "transform 0.15s ease"
                        }}
                    >
                        {finalizado ? "↻" : "▶"}
                    </div>
                )}

                {legendaAtual && (
                    <div
                        aria-live="polite"
                        style={{
                            position: "absolute",
                            bottom: "14px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            maxWidth: "88%",
                            padding: "6px 14px",
                            borderRadius: "8px",
                            backgroundColor: "rgba(15, 23, 42, 0.84)",
                            color: "#FFFFFF",
                            fontSize: "0.92rem",
                            fontWeight: "600",
                            lineHeight: "1.4",
                            textAlign: "center",
                            pointerEvents: "none",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
                        }}
                    >
                        {legendaAtual}
                    </div>
                )}
            </div>

            {/* BARRA DE CONTROLES CUSTOMIZADA (00:00 ATÉ DURAÇÃO DO RECORTE) */}
            <div
                style={{
                    width: "100%",
                    background: "linear-gradient(180deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.98) 100%)",
                    padding: "10px 16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    color: "#FFFFFF"
                }}
            >
                {/* Linha do tempo exclusiva do trecho (0% a 100%) */}
                <input
                    type="range"
                    min={0}
                    max={duracaoClip}
                    step={0.05}
                    value={tempoRelativo}
                    onChange={aoArrastarBarra}
                    style={{
                        width: "100%",
                        height: "6px",
                        cursor: "pointer",
                        accentColor: "#8B5CF6",
                        background: `linear-gradient(to right, #8B5CF6 ${percentual}%, #475569 ${percentual}%)`,
                        borderRadius: "999px"
                    }}
                />

                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        flexWrap: "wrap"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <button
                            type="button"
                            onClick={alternarPlayPause}
                            aria-label={reproduzindo ? "Pausar vídeo" : "Reproduzir vídeo"}
                            style={{
                                background: "none",
                                border: "none",
                                color: "#FFFFFF",
                                fontSize: "1.1rem",
                                fontWeight: "700",
                                cursor: "pointer",
                                padding: "2px 6px"
                            }}
                            title={reproduzindo ? "Pausar (Espaço)" : "Reproduzir (Espaço)"}
                        >
                            {reproduzindo ? "⏸" : finalizado ? "↻" : "▶"}
                        </button>

                        <span style={{ fontSize: "0.85rem", fontWeight: "600", fontVariantNumeric: "tabular-nums", color: "#E2E8F0" }}>
                            {formatarTempo(tempoRelativo)} / {formatarTempo(duracaoClip)}
                        </span>

                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginLeft: "4px" }}>
                            <button
                                type="button"
                                onClick={alternarMute}
                                aria-label={mutado ? "Ativar som" : "Silenciar som"}
                                style={{
                                    background: "none",
                                    border: "none",
                                    color: "#FFFFFF",
                                    fontSize: "1rem",
                                    cursor: "pointer",
                                    padding: "2px"
                                }}
                                title={mutado ? "Ativar som (M)" : "Silenciar (M)"}
                            >
                                {mutado || volume === 0 ? "🔇" : "🔊"}
                            </button>
                            <input
                                type="range"
                                aria-label="Controle de volume"
                                min={0}
                                max={1}
                                step={0.05}
                                value={mutado ? 0 : volume}
                                onChange={alterarVolume}
                                style={{ width: "68px", cursor: "pointer", accentColor: "#8B5CF6" }}
                            />
                        </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span style={{ fontSize: "0.72rem", color: "#94A3B8" }}>
                            Espaço • ←/→ 5s • F • M
                        </span>

                        {blocosLegenda.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setLegendasAtivas((v) => !v)}
                                aria-label={legendasAtivas ? "Desativar legendas" : "Ativar legendas"}
                                aria-pressed={legendasAtivas}
                                style={{
                                    background: legendasAtivas ? "#8B5CF6" : "rgba(255,255,255,0.12)",
                                    border: "1px solid rgba(255,255,255,0.25)",
                                    borderRadius: "6px",
                                    color: "#FFFFFF",
                                    fontSize: "0.75rem",
                                    fontWeight: "800",
                                    padding: "4px 8px",
                                    cursor: "pointer",
                                }}
                                title={legendasAtivas ? "Ocultar legendas (CC)" : "Mostrar legendas (CC)"}
                            >
                                CC
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={alternarVelocidade}
                            style={{
                                background: "rgba(255,255,255,0.12)",
                                border: "1px solid rgba(255,255,255,0.2)",
                                borderRadius: "6px",
                                color: "#FFFFFF",
                                fontSize: "0.78rem",
                                fontWeight: "700",
                                padding: "4px 8px",
                                cursor: "pointer"
                            }}
                            title="Velocidade de reprodução"
                        >
                            {velocidade}x
                        </button>

                        <button
                            type="button"
                            onClick={alternarTelaCheia}
                            style={{
                                background: "none",
                                border: "none",
                                color: "#FFFFFF",
                                fontSize: "1.1rem",
                                cursor: "pointer",
                                padding: "2px 6px"
                            }}
                            title="Tela cheia (F)"
                        >
                            ⛶
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function PlayerVideoSimples({
    src,
    ehVideoVertical,
    mostrarAtalhos = true,
    tempoInicial = 0,
    textoLegenda = "",
    salvarProgressoAutomaticamente = true,
    aoAlterarReproducao,
    aoSalvarTempo,
}) {
    const videoRef = useRef(null);
    const osdTimerRef = useRef(null);
    const salvarRef = useRef(aoSalvarTempo);
    const [mensagemOsd, setMensagemOsd] = useState("");
    const [legendasAtivas, setLegendasAtivas] = useState(true);
    const [duracaoVideo, setDuracaoVideo] = useState(60);
    const [tempoAtual, setTempoAtual] = useState(0);

    const blocosLegenda = construirBlocosLegenda(textoLegenda, duracaoVideo);
    const legendaAtual =
        legendasAtivas && blocosLegenda.length > 0
            ? obterLegendaNoSegundo(blocosLegenda, tempoAtual)
            : "";

    const salvarAutoSimpleRef = useRef(salvarProgressoAutomaticamente);
    const ultimoTempoSimpleRef = useRef(0);

    useEffect(() => {
        salvarRef.current = aoSalvarTempo;
        salvarAutoSimpleRef.current = salvarProgressoAutomaticamente;
    }, [aoSalvarTempo, salvarProgressoAutomaticamente]);

    const mostrarOsd = useCallback((texto, duracaoMs = 950) => {
        setMensagemOsd(texto);
        if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        osdTimerRef.current = setTimeout(() => setMensagemOsd(""), duracaoMs);
    }, []);

    useEffect(() => {
        const videoEl = videoRef.current;
        return () => {
            if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
            if (!salvarAutoSimpleRef.current) return;
            const dur =
                videoEl && Number.isFinite(videoEl.duration) ? videoEl.duration : Infinity;
            const atual =
                videoEl && Number.isFinite(videoEl.currentTime) && videoEl.currentTime > 0
                    ? videoEl.currentTime
                    : ultimoTempoSimpleRef.current;
            if (atual > 0.5 && atual < dur - 1.5) {
                salvarRef.current?.(atual, true);
            }
        };
    }, []);

    useAtalhosPlayer({
        ativo: true,
        alternarPlayPause: () => {
            const v = videoRef.current;
            if (!v) return;
            if (v.paused) {
                v.play();
                mostrarOsd("▶ Reproduzindo");
            } else {
                v.pause();
                mostrarOsd("⏸ Pausado");
            }
        },
        moverSegundos: (delta) => {
            const v = videoRef.current;
            if (!v) return;
            const maxTempo = Number.isFinite(v.duration) && v.duration > 0 ? v.duration - 0.2 : v.currentTime + Math.abs(delta);
            const alvo = Math.min(Math.max(0, v.currentTime + delta), Math.max(0, maxTempo));
            v.currentTime = alvo;
            ultimoTempoSimpleRef.current = alvo;
            if (salvarProgressoAutomaticamente) {
                salvarRef.current?.(alvo, true);
            }
            mostrarOsd(delta < 0 ? `↺ ${delta}s` : `↻ +${delta}s`);
        },
        alternarTelaCheia: () => {
            const v = videoRef.current;
            if (!v) return;
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
            } else if (v.requestFullscreen) {
                v.requestFullscreen().catch(() => {});
            }
        },
        alternarMute: () => {
            const v = videoRef.current;
            if (!v) return;
            v.muted = !v.muted;
            mostrarOsd(v.muted ? "🔇 Mudo" : "🔊 Som ativado");
        },
    });

    return (
        <div style={{ position: "relative", width: "100%", maxWidth: ehVideoVertical ? "320px" : "680px" }}>
            <video
                ref={videoRef}
                controls
                preload="metadata"
                src={src}
                onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    const dur = Number.isFinite(v.duration) ? v.duration : 0;
                    if (dur > 0) setDuracaoVideo(dur);
                    if (
                        salvarProgressoAutomaticamente &&
                        Number(tempoInicial) > 1 &&
                        (dur <= 0 || Number(tempoInicial) < dur - 2)
                    ) {
                        v.currentTime = Number(tempoInicial);
                        mostrarOsd(`▶ Retomando de ${formatarTempo(tempoInicial)}`, 2200);
                    }
                }}
                onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (Number.isFinite(v.currentTime)) {
                        ultimoTempoSimpleRef.current = v.currentTime;
                        setTempoAtual(v.currentTime);
                        if (salvarProgressoAutomaticamente) {
                            salvarRef.current?.(v.currentTime, false);
                        }
                    }
                }}
                onPlay={() => aoAlterarReproducao?.(true)}
                onPause={(e) => {
                    aoAlterarReproducao?.(false);
                    const v = e.currentTarget;
                    const dur = Number.isFinite(v.duration) ? v.duration : Infinity;
                    if (salvarProgressoAutomaticamente && v.currentTime < dur - 1.5) {
                        salvarRef.current?.(v.currentTime, true);
                    }
                }}
                onEnded={() => {
                    aoAlterarReproducao?.(false);
                    if (salvarProgressoAutomaticamente) {
                        salvarRef.current?.(0, true);
                    }
                }}
                style={{
                    width: "100%",
                    maxHeight: ehVideoVertical ? "560px" : "440px",
                    borderRadius: "16px",
                    background: "#000",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.15)",
                    display: "block",
                }}
            />
            {legendaAtual && (
                <div
                    aria-live="polite"
                    style={{
                        position: "absolute",
                        bottom: mostrarAtalhos ? "74px" : "52px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: "88%",
                        padding: "5px 12px",
                        borderRadius: "8px",
                        backgroundColor: "rgba(15, 23, 42, 0.84)",
                        color: "#FFFFFF",
                        fontSize: "0.86rem",
                        fontWeight: "600",
                        lineHeight: "1.35",
                        textAlign: "center",
                        pointerEvents: "none",
                    }}
                >
                    {legendaAtual}
                </div>
            )}
            {blocosLegenda.length > 0 && (
                <button
                    type="button"
                    onClick={() => setLegendasAtivas((v) => !v)}
                    aria-label={legendasAtivas ? "Desativar legendas" : "Ativar legendas"}
                    aria-pressed={legendasAtivas}
                    style={{
                        position: "absolute",
                        top: "12px",
                        right: "12px",
                        padding: "4px 9px",
                        borderRadius: "6px",
                        border: "1px solid rgba(255,255,255,0.3)",
                        backgroundColor: legendasAtivas ? "rgba(139, 92, 246, 0.92)" : "rgba(15, 23, 42, 0.75)",
                        color: "#FFFFFF",
                        fontSize: "0.73rem",
                        fontWeight: "800",
                        cursor: "pointer",
                    }}
                    title={legendasAtivas ? "Ocultar legendas (CC)" : "Mostrar legendas (CC)"}
                >
                    CC {legendasAtivas ? "ON" : "OFF"}
                </button>
            )}
            {mensagemOsd && (
                <div
                    style={{
                        position: "absolute",
                        top: "14px",
                        left: "14px",
                        padding: "6px 12px",
                        borderRadius: "999px",
                        backgroundColor: "rgba(15, 23, 42, 0.85)",
                        border: "1px solid rgba(255,255,255,0.22)",
                        color: "#FFFFFF",
                        fontSize: "0.8rem",
                        fontWeight: "700",
                        pointerEvents: "none",
                    }}
                >
                    {mensagemOsd}
                </div>
            )}
            {mostrarAtalhos && (
                <p style={{ margin: "8px 0 0", fontSize: "0.75rem", color: "var(--rx-text-soft)", fontWeight: "600" }}>
                    Atalhos no vídeo: Espaço (Play/Pausa) • ← / → (5s) • F (Tela cheia) • M (Mudo)
                </p>
            )}
        </div>
    );
}

function Course() {
    const [searchParams] = useSearchParams();
    const cursoIdParam = searchParams.get("id");
    const aulaParam = searchParams.get("aula");
    const modoUrl = searchParams.get("modo");
    const modoBiblioteca = searchParams.get("origem") === "biblioteca";
    const modoPreviewGestor = searchParams.get("preview") === "gestor";
    const abasPermitidasBiblioteca = ["original", "organizacao", "revisao", "documentacao", "tutor", "fixacao"];
    const abaInicialResolvida =
        modoBiblioteca && !abasPermitidasBiblioteca.includes(modoUrl)
            ? "revisao"
            : modoUrl || "original";

    const [usuarioLogado] = useState(lerUsuarioLogado);
    const uidAluno = obterUidAluno(usuarioLogado);

    const [curso, setCurso] = useState(null);
    const [recursoAtual, setRecursoAtual] = useState(null);
    const [abaAtiva, setAbaAtiva] = useState(abaInicialResolvida);
    const [modoVideo, setModoVideo] = useState("original"); // "original" primeiro, "short" em segundo
    const [carregando, setCarregando] = useState(true);
    const [aulasConcluidas, setAulasConcluidas] = useState([]);
    const [bloqueioPorAula, setBloqueioPorAula] = useState({});
    const [errosPorAula, setErrosPorAula] = useState({});
    const [resumoMatricula, setResumoMatricula] = useState({
        matriculaId: null,
        statusMatricula: null,
        totalTentativasQuiz: 0,
        totalAcertosQuiz: 0,
        notaAtual: 0,
    });
    const [perguntasVistasPorAula, setPerguntasVistasPorAula] = useState({});
    const [perguntasVistasBiblioteca, setPerguntasVistasBiblioteca] = useState({});
    const [midiaReproduzindo, setMidiaReproduzindo] = useState(false);
    const [fixacaoSessaoKey, setFixacaoSessaoKey] = useState(1);
    const segundosRevisaoRef = useRef(0);

    const [favoritas, setFavoritas] = useState(() => lerAulasFavoritas(uidAluno));
    const [notasMapa, setNotasMapa] = useState(() => lerTodasNotasAulas(uidAluno));
    const [mostrarCertificado, setMostrarCertificado] = useState(false);
    const [matriculaDataCriacao, setMatriculaDataCriacao] = useState(null);
    const [erroTurma, setErroTurma] = useState("");
    const [naoMatriculado, setNaoMatriculado] = useState(false);
    const [matriculandoAgora, setMatriculandoAgora] = useState(false);
    const [recargaKey, setRecargaKey] = useState(0);
    const [conversasTutorPorAula, setConversasTutorPorAula] = useState({});
    const [tempoVideoPorAula, setTempoVideoPorAula] = useState({});
    const [avaliacoesAlunoPorAula, setAvaliacoesAlunoPorAula] = useState({});
    const [reportesAlunoNoCurso, setReportesAlunoNoCurso] = useState([]);
    const [modalReporteContexto, setModalReporteContexto] = useState(null);
    const [mostrarModalAvaliacao, setMostrarModalAvaliacao] = useState(false);
    const [anotacoesAbertasPorAula, setAnotacoesAbertasPorAula] = useState({});
    const [listaAulasAberta, setListaAulasAberta] = useState(
        () => typeof window === "undefined" || window.innerWidth > 900
    );

    const matriculaIdRef = useRef(null);
    const aulasConcluidasRef = useRef([]);
    const tempoVideoPorAulaRef = useRef({});
    const ultimoSyncLocalRef = useRef(0);
    const ultimoSyncServidorRef = useRef(0);

    const idUsuarioChave = usuarioLogado?.id || "anon";
    const ehPerfilGestor = ["GESTOR", "ADMIN", "SUPER_ADMIN"].includes(
        String(usuarioLogado?.nivelAcesso || "").toUpperCase()
    );

    useEffect(() => {
        const buscarCurso = async () => {
            setCarregando(true);
            try {
                let dadosCurso = null;
                if (cursoIdParam) {
                    const res = await fetch(`${URL_BACKEND}/cursos/${cursoIdParam}`);
                    if (res.ok) {
                        dadosCurso = await res.json();
                    }
                } else {
                    const res = await fetch(`${URL_BACKEND}/cursos`);
                    if (res.ok) {
                        const lista = await res.json();
                        if (Array.isArray(lista) && lista.length > 0) {
                            dadosCurso = lista[0];
                        }
                    }
                }

                if (dadosCurso) {
                    const usuarioAtual = lerUsuarioLogado();
                    if (!usuarioPodeAcessarCurso(usuarioAtual, dadosCurso)) {
                        setCurso(null);
                        setCarregando(false);
                        return;
                    }
                    const listaFinal = [...(dadosCurso.recursos || [])].sort(
                        (a, b) => (a.ordem || 0) - (b.ordem || 0)
                    );
                    dadosCurso.recursos = listaFinal;
                    setCurso(dadosCurso);

                    const chaves = gerarChavesCurso(usuarioAtual?.id, dadosCurso.id);

                    let salvasLocal = [];
                    try {
                        const salvas = JSON.parse(
                            localStorage.getItem(chaves.progresso) || "[]"
                        );
                        salvasLocal = Array.isArray(salvas) ? salvas : [];
                    } catch {
                        salvasLocal = [];
                    }

                    matriculaIdRef.current = null;
                    setNaoMatriculado(false);
                    let matSincronizada = null;
                    if (!modoBiblioteca) {
                        if (usuarioAtual?.id) {
                            try {
                                const resMats = await fetch(`${URL_BACKEND}/matriculas/aluno/${usuarioAtual.id}`);
                                let mat = null;
                                if (resMats.ok) {
                                    const listaMats = await resMats.json();
                                    mat = Array.isArray(listaMats)
                                        ? listaMats.find((m) => m?.curso?.id === dadosCurso.id)
                                        : null;
                                }
                                if (!mat) {
                                    const nivelAtual = String(usuarioAtual?.nivelAcesso || "").toUpperCase();
                                    const ehAdminOuSuper =
                                        nivelAtual === "ADMIN" || nivelAtual === "SUPER_ADMIN";
                                    const podePreview =
                                        (ehAdminOuSuper && (modoPreviewGestor || dadosCurso.ativo === false)) ||
                                        (nivelAtual === "GESTOR" && modoPreviewGestor && dadosCurso.ativo !== false);
                                    if (!podePreview) {
                                        setNaoMatriculado(true);
                                        setCarregando(false);
                                        return;
                                    }
                                } else if (mat?.id) {
                                    matriculaIdRef.current = mat.id;
                                    setMatriculaDataCriacao(mat.dataMatricula || null);
                                    const idsDb = Array.isArray(mat.recursosConcluidos)
                                        ? mat.recursosConcluidos.map((r) => r.id)
                                        : [];
                                    const unificados = Array.from(new Set([...salvasLocal, ...idsDb]));
                                    const pendentesSync = salvasLocal.filter((id) => !idsDb.includes(id));

                                    if (pendentesSync.length > 0) {
                                        for (const rid of pendentesSync) {
                                            const resConcluir = await fetch(
                                                `${URL_BACKEND}/matriculas/${mat.id}/recursos/${rid}/concluir`,
                                                { method: "POST" }
                                            ).catch(() => null);
                                            if (resConcluir?.ok) {
                                                mat = await resConcluir.json();
                                            }
                                        }
                                        const pctSync = listaFinal.length > 0
                                            ? Math.min(100, Math.round((unificados.length * 100) / listaFinal.length))
                                            : 0;
                                        const resProg = await fetch(`${URL_BACKEND}/matriculas/${mat.id}/progresso`, {
                                            method: "PATCH",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ percentual: pctSync }),
                                        }).catch(() => null);
                                        if (resProg?.ok) {
                                            mat = await resProg.json();
                                        }
                                    }

                                    salvasLocal = unificados;
                                    persistirJsonLocal(chaves.progresso, unificados);
                                    matSincronizada = mat;
                                }
                            } catch (syncErr) {
                                console.warn("Erro ao sincronizar matrícula:", syncErr);
                            }
                        } else {
                            setNaoMatriculado(true);
                            setCarregando(false);
                            return;
                        }
                    }

                    const salvasEfetivas = modoBiblioteca ? [] : salvasLocal;
                    aulasConcluidasRef.current = salvasEfetivas;
                    setAulasConcluidas(salvasEfetivas);

                    if (listaFinal.length > 0) {
                        let aulaInicial = listaFinal[0];
                        if (aulaParam) {
                            const idxParam = listaFinal.findIndex(
                                (r) => String(r.id) === String(aulaParam)
                            );
                            if (idxParam >= 0) {
                                const anterior = idxParam > 0 ? listaFinal[idxParam - 1] : null;
                                if (modoBiblioteca || ehPerfilGestor || !anterior || salvasEfetivas.includes(anterior.id)) {
                                    aulaInicial = listaFinal[idxParam];
                                }
                            }
                        } else if (!modoBiblioteca && dadosCurso.permitirContinuarOndeParou !== false) {
                            const proxPendente = listaFinal.find((r, i) => {
                                if (salvasEfetivas.includes(r.id)) return false;
                                if (i === 0) return true;
                                return salvasEfetivas.includes(listaFinal[i - 1].id);
                            });
                            aulaInicial = proxPendente || listaFinal[0];
                        }
                        setRecursoAtual(aulaInicial);
                    }

                    if (modoBiblioteca) {
                        setBloqueioPorAula({});
                        setErrosPorAula({});
                        setResumoMatricula({
                            matriculaId: null,
                            statusMatricula: null,
                            totalTentativasQuiz: 0,
                            totalAcertosQuiz: 0,
                            notaAtual: 0,
                        });
                        tempoVideoPorAulaRef.current = {};
                        setTempoVideoPorAula({});
                        setPerguntasVistasPorAula({});
                    } else {
                        let tempoLocal = {};
                        if (dadosCurso.salvarProgressoAutomaticamente !== false) {
                            try {
                                const lido = JSON.parse(
                                    localStorage.getItem(chaves.tempoVideo) || "{}"
                                );
                                if (lido && typeof lido === "object") {
                                    tempoLocal = lido;
                                }
                            } catch {
                                tempoLocal = {};
                            }
                        }

                        if (matSincronizada?.id) {
                            // Banco é a fonte autoritativa para evitar burlar bloqueio limpando localStorage/aba anônima
                            const { blqDb, errDb, tempoDb, resumo } = extrairEstadoQuizMatricula(matSincronizada);
                            setBloqueioPorAula(blqDb);
                            setErrosPorAula(errDb);
                            setResumoMatricula(resumo);
                            persistirJsonLocal(chaves.bloqueio, blqDb);
                            persistirJsonLocal(chaves.erros, errDb);

                            if (dadosCurso.salvarProgressoAutomaticamente !== false) {
                                const tempoMesclado = { ...tempoLocal };
                                for (const [rid, seg] of Object.entries(tempoDb)) {
                                    if (seg > 0 || !(rid in tempoMesclado)) {
                                        tempoMesclado[rid] = seg;
                                    }
                                }
                                tempoVideoPorAulaRef.current = tempoMesclado;
                                setTempoVideoPorAula(tempoMesclado);
                                persistirJsonLocal(chaves.tempoVideo, tempoMesclado);
                            } else {
                                tempoVideoPorAulaRef.current = {};
                                setTempoVideoPorAula({});
                            }
                        } else {
                            try {
                                const blq = JSON.parse(
                                    localStorage.getItem(chaves.bloqueio) || "{}"
                                );
                                setBloqueioPorAula(blq && typeof blq === "object" ? blq : {});
                            } catch {
                                setBloqueioPorAula({});
                            }
                            try {
                                const errLocal = JSON.parse(
                                    localStorage.getItem(chaves.erros) || "{}"
                                );
                                setErrosPorAula(errLocal && typeof errLocal === "object" ? errLocal : {});
                            } catch {
                                setErrosPorAula({});
                            }
                            setResumoMatricula({
                                matriculaId: null,
                                statusMatricula: null,
                                totalTentativasQuiz: 0,
                                totalAcertosQuiz: 0,
                                notaAtual: 0,
                            });
                            tempoVideoPorAulaRef.current = tempoLocal;
                            setTempoVideoPorAula(tempoLocal);
                        }

                        try {
                            const hist = JSON.parse(
                                localStorage.getItem(chaves.historico) || "{}"
                            );
                            setPerguntasVistasPorAula(hist && typeof hist === "object" ? hist : {});
                        } catch {
                            setPerguntasVistasPorAula({});
                        }
                    }
                }
            } catch (err) {
                console.error("Erro ao carregar curso:", err);
            } finally {
                setCarregando(false);
            }
        };

        buscarCurso();
    }, [cursoIdParam, aulaParam, ehPerfilGestor, modoBiblioteca, modoPreviewGestor, recargaKey]);

    const cursoIdAtual = curso?.id;
    const totalAulasCurso = curso?.recursos?.length || 0;
    const salvarProgressoVideoAtivo = !modoBiblioteca && curso?.salvarProgressoAutomaticamente !== false;

    useEffect(() => {
        if (!cursoIdAtual || !usuarioLogado?.id) return undefined;
        let cancelado = false;
        carregarFeedbacksAlunoCurso(cursoIdAtual, usuarioLogado.id)
            .then((dados) => {
                if (cancelado || !dados) return;
                const mapaAv = {};
                if (Array.isArray(dados.avaliacoes)) {
                    for (const av of dados.avaliacoes) {
                        if (av?.recursoId) {
                            mapaAv[av.recursoId] = av;
                        }
                    }
                }
                setAvaliacoesAlunoPorAula(mapaAv);
                setReportesAlunoNoCurso(
                    Array.isArray(dados.meusReportes) ? dados.meusReportes : []
                );
            })
            .catch(() => {});
        return () => {
            cancelado = true;
        };
    }, [cursoIdAtual, usuarioLogado?.id]);

    const salvarTempoVideoAula = useCallback((recursoId, segundos, forcar = false) => {
        if (modoBiblioteca || !recursoId || !cursoIdAtual || !salvarProgressoVideoAtivo) return;
        const tempoLimpo = Math.max(0, Math.round((Number(segundos) || 0) * 10) / 10);
        const proximoMapa = {
            ...tempoVideoPorAulaRef.current,
            [recursoId]: tempoLimpo,
        };
        tempoVideoPorAulaRef.current = proximoMapa;

        const agora = Date.now();
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);
        if (forcar || agora - ultimoSyncLocalRef.current >= 2000) {
            ultimoSyncLocalRef.current = agora;
            persistirJsonLocal(chaves.tempoVideo, proximoMapa);
            if (forcar) {
                setTempoVideoPorAula(proximoMapa);
            }
        }

        const matId = matriculaIdRef.current;
        if (matId && (forcar || agora - ultimoSyncServidorRef.current >= 5000)) {
            ultimoSyncServidorRef.current = agora;
            fetch(`${URL_BACKEND}/matriculas/${matId}/aulas/${recursoId}/tempo`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tempoSegundos: tempoLimpo }),
                keepalive: Boolean(forcar),
            }).catch(() => {});
        }
    }, [cursoIdAtual, idUsuarioChave, salvarProgressoVideoAtivo, modoBiblioteca]);

    useEffect(() => {
        if (!salvarProgressoVideoAtivo || !recursoAtual?.id) return undefined;
        const flushAoSair = () => {
            const rid = recursoAtual.id;
            const atual = tempoVideoPorAulaRef.current[rid];
            if (Number.isFinite(atual)) {
                salvarTempoVideoAula(rid, atual, true);
            }
        };
        window.addEventListener("pagehide", flushAoSair);
        return () => window.removeEventListener("pagehide", flushAoSair);
    }, [recursoAtual?.id, salvarProgressoVideoAtivo, salvarTempoVideoAula]);

    const aplicarMatriculaAtualizada = useCallback((matAtualizada) => {
        if (!matAtualizada || !cursoIdAtual) return;
        const { blqDb, errDb, resumo } = extrairEstadoQuizMatricula(matAtualizada);
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);
        setBloqueioPorAula(blqDb);
        setErrosPorAula(errDb);
        setResumoMatricula(resumo);
        persistirJsonLocal(chaves.bloqueio, blqDb);
        persistirJsonLocal(chaves.erros, errDb);
        if (matAtualizada.status === "CONCLUIDA") {
            registrarConclusaoCursoGamificacao(uidAluno, cursoIdAtual);
        }
    }, [cursoIdAtual, idUsuarioChave, uidAluno]);

    const marcarAulaComoConcluida = useCallback((recursoId) => {
        if (modoBiblioteca || !recursoId || !cursoIdAtual) return;
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);
        const tituloDaAula =
            curso?.recursos?.find((r) => r.id === recursoId)?.titulo || "Aula";
        registrarResultadoQuiz(uidAluno, {
            cursoId: cursoIdAtual,
            cursoTitulo: curso?.titulo,
            recursoId,
            tituloAula: tituloDaAula,
            acertou: true,
        });

        setBloqueioPorAula((prev) => {
            if (!prev[recursoId]) return prev;
            const prox = { ...prev, [recursoId]: false };
            persistirJsonLocal(chaves.bloqueio, prox);
            return prox;
        });

        setErrosPorAula((prev) => {
            if (!prev[recursoId]) return prev;
            const prox = { ...prev, [recursoId]: 0 };
            persistirJsonLocal(chaves.erros, prox);
            return prox;
        });

        const atuais = aulasConcluidasRef.current;
        if (!atuais.includes(recursoId)) {
            const atualizadas = [...atuais, recursoId];
            aulasConcluidasRef.current = atualizadas;
            setAulasConcluidas(atualizadas);

            if (
                totalAulasCurso > 0 &&
                atualizadas.length >= totalAulasCurso &&
                String(curso?.criterioConclusao || "").toUpperCase() !== "AVALIACOES"
            ) {
                registrarConclusaoCursoGamificacao(uidAluno, cursoIdAtual);
            }

            persistirJsonLocal(chaves.progresso, atualizadas);
        }

        const matId = matriculaIdRef.current;
        if (matId) {
            fetch(`${URL_BACKEND}/matriculas/${matId}/quiz/tentativa`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ recursoId, acertou: true }),
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((matAtualizada) => {
                    if (matAtualizada) {
                        aplicarMatriculaAtualizada(matAtualizada);
                    }
                })
                .catch((err) => {
                    console.warn("Erro ao registrar acerto do quiz:", err);
                });
        } else {
            setResumoMatricula((prev) => {
                const totalT = prev.totalTentativasQuiz + 1;
                const totalA = prev.totalAcertosQuiz + 1;
                return {
                    ...prev,
                    totalTentativasQuiz: totalT,
                    totalAcertosQuiz: totalA,
                    notaAtual: Math.round((totalA * 1000) / totalT) / 10,
                };
            });
        }
    }, [
        cursoIdAtual,
        idUsuarioChave,
        totalAulasCurso,
        uidAluno,
        curso?.titulo,
        curso?.recursos,
        curso?.criterioConclusao,
        aplicarMatriculaAtualizada,
        modoBiblioteca,
    ]);

    const registrarErroQuiz = useCallback((recursoId) => {
        if (modoBiblioteca || !recursoId || !cursoIdAtual) return;
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);
        const tentativasMax = Math.max(1, Number(curso?.tentativasQuiz) || 3);
        const tituloDaAula =
            curso?.recursos?.find((r) => r.id === recursoId)?.titulo || "Aula";
        registrarResultadoQuiz(uidAluno, {
            cursoId: cursoIdAtual,
            cursoTitulo: curso?.titulo,
            recursoId,
            tituloAula: tituloDaAula,
            acertou: false,
        });

        setErrosPorAula((prev) => {
            const novosErros = Number(prev[recursoId] || 0) + 1;
            const prox = { ...prev, [recursoId]: novosErros };
            persistirJsonLocal(chaves.erros, prox);

            if (novosErros >= tentativasMax) {
                segundosRevisaoRef.current = 0;
                setBloqueioPorAula((prevBlq) => {
                    const proxBlq = { ...prevBlq, [recursoId]: true };
                    persistirJsonLocal(chaves.bloqueio, proxBlq);
                    return proxBlq;
                });
            }
            return prox;
        });

        const matId = matriculaIdRef.current;
        if (matId) {
            fetch(`${URL_BACKEND}/matriculas/${matId}/quiz/tentativa`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ recursoId, acertou: false }),
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((matAtualizada) => {
                    if (matAtualizada) {
                        aplicarMatriculaAtualizada(matAtualizada);
                    }
                })
                .catch((err) => {
                    console.warn("Erro ao registrar erro do quiz:", err);
                });
        } else {
            setResumoMatricula((prev) => {
                const totalT = prev.totalTentativasQuiz + 1;
                const totalA = prev.totalAcertosQuiz;
                return {
                    ...prev,
                    totalTentativasQuiz: totalT,
                    notaAtual: Math.round((totalA * 1000) / totalT) / 10,
                };
            });
        }
    }, [
        cursoIdAtual,
        idUsuarioChave,
        uidAluno,
        curso?.titulo,
        curso?.recursos,
        curso?.tentativasQuiz,
        aplicarMatriculaAtualizada,
        modoBiblioteca,
    ]);

    const handleAlternarFavorita = () => {
        if (!recursoAtual?.id) return;
        const nova = alternarAulaFavorita(uidAluno, {
            cursoId: curso?.id,
            cursoTitulo: curso?.titulo,
            recursoId: recursoAtual.id,
            recursoTitulo: recursoAtual.titulo,
        });
        setFavoritas(nova);
    };

    const handleAlterarNota = (texto) => {
        if (!recursoAtual?.id) return;
        const novoMapa = salvarNotaAula(
            uidAluno,
            {
                cursoId: curso?.id,
                cursoTitulo: curso?.titulo,
                recursoId: recursoAtual.id,
                recursoTitulo: recursoAtual.titulo,
            },
            texto
        );
        setNotasMapa({ ...novoMapa });
    };

    const desbloquearQuizDaAula = useCallback((recursoId) => {
        if (modoBiblioteca || !recursoId || !cursoIdAtual) return;
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);

        setBloqueioPorAula((prev) => {
            if (!prev[recursoId]) return prev;
            const prox = { ...prev, [recursoId]: false };
            persistirJsonLocal(chaves.bloqueio, prox);
            return prox;
        });

        setErrosPorAula((prev) => {
            if (!prev[recursoId]) return prev;
            const prox = { ...prev, [recursoId]: 0 };
            persistirJsonLocal(chaves.erros, prox);
            return prox;
        });

        const matId = matriculaIdRef.current;
        if (matId) {
            fetch(`${URL_BACKEND}/matriculas/${matId}/quiz/desbloquear`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ recursoId }),
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((matAtualizada) => {
                    if (matAtualizada) {
                        aplicarMatriculaAtualizada(matAtualizada);
                    }
                })
                .catch((err) => {
                    console.warn("Erro ao desbloquear revisão do quiz:", err);
                });
        }
    }, [cursoIdAtual, idUsuarioChave, aplicarMatriculaAtualizada, modoBiblioteca]);

    const registrarPerguntaVista = useCallback((recursoId, textoPergunta) => {
        if (modoBiblioteca || !recursoId || !cursoIdAtual || !textoPergunta) return;
        const chaves = gerarChavesCurso(idUsuarioChave, cursoIdAtual);
        setPerguntasVistasPorAula((prev) => {
            const atuais = Array.isArray(prev[recursoId]) ? prev[recursoId] : [];
            if (atuais.includes(textoPergunta)) return prev;
            const atualizada = [...atuais, textoPergunta].slice(-15);
            const prox = { ...prev, [recursoId]: atualizada };
            persistirJsonLocal(chaves.historico, prox);
            return prox;
        });
    }, [cursoIdAtual, idUsuarioChave, modoBiblioteca]);

    const urlMidia = (caminho) => resolverUrlMidia(caminho);

    const recursosDoCurso = curso?.recursos || [];
    const indiceAtual = recursosDoCurso.findIndex((r) => r.id === recursoAtual?.id);

    const alternarAba = (novaAba) => {
        setMidiaReproduzindo(false);
        segundosRevisaoRef.current = 0;
        if (novaAba === "fixacao") {
            setFixacaoSessaoKey((k) => k + 1);
        }
        setAbaAtiva(novaAba);
    };

    const aulaDesbloqueada = (idx) => {
        if (ehPerfilGestor || idx <= 0) return true;
        const anterior = recursosDoCurso[idx - 1];
        return anterior ? aulasConcluidas.includes(anterior.id) : true;
    };

    const abrirModalReporte = (aba = abaAtiva, enunciado = "") => {
        setModalReporteContexto({
            abaOrigem: aba || abaAtiva || "original",
            enunciadoQuestao: enunciado || "",
        });
    };

    const alternarAnotacoesAula = (recursoId) => {
        if (!recursoId) return;
        setAnotacoesAbertasPorAula((prev) => ({
            ...prev,
            [recursoId]: !prev[recursoId],
        }));
    };

    const selecionarAula = (rec, idx, forcarAbaOriginal = false) => {
        const indiceAlvo = idx !== undefined ? idx : recursosDoCurso.findIndex((r) => r.id === rec?.id);
        if (!aulaDesbloqueada(indiceAlvo)) return;
        setMidiaReproduzindo(false);
        segundosRevisaoRef.current = 0;
        setRecursoAtual(rec);
        setModoVideo("original");
        setAbaAtiva((abaAtual) =>
            forcarAbaOriginal || abaAtual === "fixacao" ? "original" : abaAtual
        );
        if (typeof window !== "undefined") {
            if (window.innerWidth <= 900) {
                setListaAulasAberta(false);
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    const irParaAulaAnterior = () => {
        if (indiceAtual > 0) {
            selecionarAula(recursosDoCurso[indiceAtual - 1], indiceAtual - 1);
        }
    };

    const irParaProximaAula = () => {
        if (indiceAtual >= 0 && indiceAtual < recursosDoCurso.length - 1) {
            selecionarAula(recursosDoCurso[indiceAtual + 1], indiceAtual + 1);
        }
    };

    const temVideoOriginalMomento = Boolean(recursoAtual?.urlVideoOriginal);
    const temArquivoVideoSimples = Boolean(
        recursoAtual?.urlArquivo &&
            (recursoAtual.tipo === "VIDEO" ||
                recursoAtual.tipo === "SHORTS" ||
                recursoAtual.urlArquivo.toLowerCase().endsWith(".mp4"))
    );
    const temVideoNaAula = Boolean(temVideoOriginalMomento || temArquivoVideoSimples);
    const tempoIni = Number(recursoAtual?.tempoInicio || 0);
    const tempoFim = Number(recursoAtual?.tempoFim || 0);

    const ehVideoVertical =
        modoVideo === "short" &&
        recursoAtual?.tipo === "SHORTS" &&
        recursoAtual?.urlArquivo?.toLowerCase().endsWith(".mp4");

    const urlSlidesAula = recursoAtual?.urlSlides || "";
    const urlAudioAula = recursoAtual?.urlAudioResumo || "";
    const urlPdfResumoAula = recursoAtual?.urlPdfResumo || "";
    const urlPdfTranscricaoAula = recursoAtual?.urlPdfTranscricao || "";

    const abaEfetiva =
        modoBiblioteca && !abasPermitidasBiblioteca.includes(abaAtiva)
            ? "revisao"
            : abaAtiva;

    const tentativasMaxCurso = Math.max(1, Number(curso?.tentativasQuiz) || 3);
    const errosAtualAula = recursoAtual?.id ? Number(errosPorAula[recursoAtual.id] || 0) : 0;
    const estaBloqueadoAtual = Boolean(
        !modoBiblioteca && recursoAtual?.id && bloqueioPorAula[recursoAtual.id]
    );
    const requerReproducaoVideo = abaEfetiva === "original" && temVideoNaAula;
    const metaRevisao = 15;
    const conclusaoInfo = verificarRequisitoConclusaoCurso({
        curso,
        aulasConcluidasCount: aulasConcluidas.length,
        totalAulas: recursosDoCurso.length,
        notaAtual: resumoMatricula.notaAtual,
        totalTentativasQuiz: resumoMatricula.totalTentativasQuiz,
        statusMatricula: resumoMatricula.statusMatricula,
    });
    const cursoJaConcluido = !modoBiblioteca && conclusaoInfo.concluidoReal;
    const validadeCurso = curso
        ? avaliarValidadeCurso(curso, modoBiblioteca ? null : matriculaDataCriacao, cursoJaConcluido)
        : null;
    const cursoBloqueadoPorValidade = Boolean(
        !carregando && curso && !cursoJaConcluido && (validadeCurso?.bloqueado || (!modoBiblioteca && erroTurma))
    );

    useEffect(() => {
        if (modoBiblioteca || !estaBloqueadoAtual || !recursoAtual?.id || abaEfetiva === "fixacao") {
            return;
        }

        const timer = setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState !== "visible") {
                return;
            }
            if (requerReproducaoVideo && !midiaReproduzindo) {
                return;
            }

            const proximo = segundosRevisaoRef.current + 1;
            segundosRevisaoRef.current = proximo;
            if (proximo >= metaRevisao) {
                clearInterval(timer);
                desbloquearQuizDaAula(recursoAtual.id);
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [modoBiblioteca, estaBloqueadoAtual, recursoAtual?.id, abaEfetiva, requerReproducaoVideo, midiaReproduzindo, desbloquearQuizDaAula]);

    const aoInteragirDownloadPdf = () => {
        if (!modoBiblioteca && estaBloqueadoAtual && recursoAtual?.id) {
            desbloquearQuizDaAula(recursoAtual.id);
        }
    };

    const confirmarMatriculaDireta = async () => {
        if (!curso?.id || !usuarioLogado?.id || matriculandoAgora) return;
        setMatriculandoAgora(true);
        setErroTurma("");
        try {
            const resp = await fetch(`${URL_BACKEND}/matriculas`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    alunoId: usuarioLogado.id,
                    cursoId: curso.id,
                }),
            });
            if (resp.ok) {
                setNaoMatriculado(false);
                setRecargaKey((k) => k + 1);
            } else {
                const errJson = await resp.json().catch(() => ({}));
                setErroTurma(errJson?.erro || "Não foi possível realizar a matrícula neste curso.");
            }
        } catch {
            setErroTurma("Erro de conexão ao realizar matrícula.");
        } finally {
            setMatriculandoAgora(false);
        }
    };

    const aoInteragirTutor = () => {
        if (!modoBiblioteca && estaBloqueadoAtual && recursoAtual?.id) {
            desbloquearQuizDaAula(recursoAtual.id);
        }
    };

    return (
        <div className={Style.course}>
            <Header />

            <div className={`${Style.coursePage} ${modoBiblioteca || naoMatriculado ? Style.coursePageBiblioteca : ""}`}>
                {/* MENU LATERAL COM AS AULAS DO CURSO (oculto na consulta direta da Biblioteca ou quando não matriculado) */}
                {!modoBiblioteca && !naoMatriculado && (
                <aside className={Style.courseSidebar}>
                    <div className={Style.sidebarHeader}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span className={Style.moduleCount}>
                                {pluralizar(recursosDoCurso.length, "Aula", "Aulas")}
                            </span>
                            {recursosDoCurso.length > 0 && (
                                <span
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "999px",
                                        backgroundColor: "var(--rx-bg-muted)",
                                        color: "var(--rx-text-muted)",
                                        fontSize: "0.78rem",
                                        fontWeight: "700"
                                    }}
                                >
                                    {aulasConcluidas.length}/{recursosDoCurso.length} Concluídas
                                </span>
                            )}
                            {(conclusaoInfo.exigeMedia || resumoMatricula.totalTentativasQuiz > 0) && (
                                <span
                                    style={{
                                        padding: "5px 10px",
                                        borderRadius: "999px",
                                        backgroundColor:
                                            conclusaoInfo.exigeMedia && !conclusaoInfo.atingiuMedia
                                                ? "var(--rx-amber-soft-strong)"
                                                : "var(--rx-green-soft)",
                                        color:
                                            conclusaoInfo.exigeMedia && !conclusaoInfo.atingiuMedia
                                                ? "var(--rx-amber-text-strong)"
                                                : "var(--rx-green-text)",
                                        fontSize: "0.78rem",
                                        fontWeight: "700",
                                    }}
                                    title={
                                        conclusaoInfo.exigeMedia
                                            ? `Mínimo para aprovação: ${conclusaoInfo.notaMinima}%`
                                            : "Aproveitamento geral nos quizzes"
                                    }
                                >
                                    Média: {resumoMatricula.totalTentativasQuiz > 0 ? `${conclusaoInfo.notaAtual}%` : "--"}
                                    {conclusaoInfo.exigeMedia ? ` / ${conclusaoInfo.notaMinima}%` : ""}
                                </span>
                            )}
                        </div>
                        <h2 className={Style.sidebarTitle}>
                            {curso ? curso.titulo : "Conteúdo do curso"}
                        </h2>
                        {validadeCurso && (
                            <p
                                style={{
                                    margin: "8px 0 0 0",
                                    fontSize: "0.78rem",
                                    fontWeight: "700",
                                    color: validadeCurso.bloqueado ? "var(--rx-red-text)" : "var(--rx-text-muted)",
                                    backgroundColor: validadeCurso.bloqueado ? "var(--rx-red-soft)" : "var(--rx-bg-subtle)",
                                    border: `1px solid ${validadeCurso.bloqueado ? "var(--rx-red-border)" : "var(--rx-border-subtle)"}`,
                                    borderRadius: "10px",
                                    padding: "6px 10px",
                                }}
                            >
                                ⏱ {validadeCurso.resumo}
                            </p>
                        )}
                    </div>

                    <details
                        className={Style.moduleCard}
                        open={listaAulasAberta}
                        onToggle={(e) => setListaAulasAberta(e.currentTarget.open)}
                    >
                        <summary className={Style.moduleSummary}>
                            <span>
                                Aulas do Curso
                                {recursosDoCurso.length > 0 && indiceAtual >= 0
                                    ? ` (${indiceAtual + 1}/${recursosDoCurso.length})`
                                    : ""}
                            </span>
                        </summary>
                        <ul className={Style.lessonList}>
                            {recursosDoCurso.map((rec, idx) => {
                                const selecionado = recursoAtual?.id === rec.id;
                                const concluida = aulasConcluidas.includes(rec.id);
                                const desbloqueada = aulaDesbloqueada(idx);
                                return (
                                    <li
                                        key={rec.id}
                                        className={`${Style.lesson} ${selecionado ? Style.lessonCurrent : ""}`}
                                        onClick={() => selecionarAula(rec, idx)}
                                        style={
                                            !desbloqueada
                                                ? { opacity: 0.5, cursor: "not-allowed" }
                                                : undefined
                                        }
                                        title={
                                            !desbloqueada
                                                ? "Responda corretamente o quiz da aula anterior para desbloquear esta aula"
                                                : concluida
                                                ? "Aula concluída"
                                                : "Clique para assistir esta aula"
                                        }
                                    >
                                        <span
                                            className={`${Style.lessonStatus} ${concluida ? Style.lessonStatusDone : ""}`}
                                        />
                                        <span className={Style.lessonName}>
                                            {idx + 1}. {rec.titulo}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </details>
                </aside>
                )}

                {/* CONTEÚDO MULTIMODAL EXCLUSIVO DA AULA (SHORT) SELECIONADA */}
                <section className={Style.lessonContent}>
                    {modoBiblioteca && (
                        <div className={Style.bibliotecaModeBanner}>
                            <div className={Style.bibliotecaBannerInfo}>
                                <span className={Style.bibliotecaBannerTag}>
                                    Modo Biblioteca • Estudo específico
                                </span>
                                <p className={Style.bibliotecaBannerText}>
                                    {curso?.titulo ? <strong>{curso.titulo}</strong> : "Material de apoio"} — consulta direta aos materiais desta aula sem alterar seu progresso no curso.
                                </p>
                            </div>
                            <div className={Style.bibliotecaBannerActions}>
                                <Link to="/biblioteca" className={Style.bibliotecaBackBtn}>
                                    ← Voltar para Biblioteca
                                </Link>
                                {curso?.id && (
                                    <Link to={`/course?id=${curso.id}`} className={Style.bibliotecaFullCourseBtn}>
                                        Ir para o curso completo
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}

                    <h3 className={Style.customizeTitle}>
                        {modoBiblioteca
                            ? `Materiais desta aula${indiceAtual >= 0 ? ` (Aula ${indiceAtual + 1})` : ""}`
                            : `Materiais exclusivos desta aula (${indiceAtual >= 0 ? `Aula ${indiceAtual + 1}` : "Aula"})`}
                    </h3>

                    {!modoBiblioteca &&
                        !carregando &&
                        curso?.emitirCertificado !== false &&
                        conclusaoInfo.concluidoReal && (
                            <div className={Style.certCompletedBanner}>
                                <div>
                                    <p className={Style.certCompletedTitle}>
                                        🎉 Parabéns! Você concluiu 100% deste curso!
                                    </p>
                                    <p className={Style.certCompletedSub}>
                                        Seu certificado corporativo de {curso.cargaHoraria || 1}h já está disponível.
                                        {resumoMatricula.totalTentativasQuiz > 0
                                            ? ` Aproveitamento nos quizzes: ${conclusaoInfo.notaAtual}%.`
                                            : ""}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className={Style.certPrimaryBtn}
                                    onClick={() => setMostrarCertificado(true)}
                                >
                                    🏆 Emitir Certificado
                                </button>
                            </div>
                        )}

                    {!modoBiblioteca && !carregando && conclusaoInfo.pendenteMedia && (
                        <div className={Style.pendingGradeBanner}>
                            <div>
                                <p className={Style.pendingGradeTitle}>
                                    🎯 Falta atingir a nota mínima para concluir este curso
                                </p>
                                <p className={Style.pendingGradeSub}>
                                    Você concluiu todas as {recursosDoCurso.length} aulas, mas sua média atual nos quizzes é{" "}
                                    <strong>{conclusaoInfo.notaAtual}%</strong> (mínimo exigido:{" "}
                                    <strong>{conclusaoInfo.notaMinima}%</strong>). Pratique novas perguntas na aba Fixação para liberar seu certificado!
                                </p>
                            </div>
                            <button
                                type="button"
                                className={Style.pendingGradeBtn}
                                onClick={() => alternarAba("fixacao")}
                            >
                                ⚡ Praticar Fixação →
                            </button>
                        </div>
                    )}

                    {naoMatriculado ? (
                        <div
                            style={{
                                padding: "36px 28px",
                                borderRadius: "20px",
                                border: "1px solid var(--rx-border-strong)",
                                backgroundColor: "var(--rx-bg-surface)",
                                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                                gap: "14px",
                            }}
                        >
                            <span
                                style={{
                                    padding: "5px 12px",
                                    borderRadius: "999px",
                                    backgroundColor: "rgba(245, 158, 11, 0.14)",
                                    color: "#D97706",
                                    fontSize: "0.78rem",
                                    fontWeight: "800",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.04em",
                                }}
                            >
                                Acesso Restrito a Alunos Matriculados
                            </span>
                            <h2 style={{ margin: 0, fontSize: "1.45rem", color: "var(--rx-text-primary)" }}>
                                Você ainda não está matriculado em &ldquo;{curso?.titulo || "este curso"}&rdquo;
                            </h2>
                            <p style={{ margin: 0, fontSize: "0.96rem", lineHeight: "1.6", color: "var(--rx-text-secondary)", maxWidth: "68ch" }}>
                                Para assistir às aulas em vídeo, acessar slides em PDF, resumos, documentação técnica, Tutor IA e responder aos quizzes de fixação, confirme sua matrícula abaixo.
                            </p>
                            {erroTurma && (
                                <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "var(--rx-red-text)" }}>
                                    ❌ {erroTurma}
                                </p>
                            )}
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginTop: "6px" }}>
                                <button
                                    type="button"
                                    onClick={confirmarMatriculaDireta}
                                    disabled={matriculandoAgora}
                                    style={{
                                        padding: "12px 22px",
                                        borderRadius: "12px",
                                        border: "none",
                                        backgroundColor: "var(--rx-primary)",
                                        color: "#FFFFFF",
                                        fontWeight: "700",
                                        fontSize: "0.95rem",
                                        cursor: "pointer",
                                    }}
                                >
                                    {matriculandoAgora ? "Matriculando..." : "✓ Confirmar Matrícula e Acessar Curso →"}
                                </button>
                                {ehPerfilGestor && (
                                    <button
                                        type="button"
                                        onClick={() => setNaoMatriculado(false)}
                                        style={{
                                            padding: "11px 18px",
                                            borderRadius: "12px",
                                            border: "1px solid var(--rx-accent-border)",
                                            backgroundColor: "var(--rx-accent-soft)",
                                            color: "var(--rx-accent-text)",
                                            fontWeight: "700",
                                            fontSize: "0.9rem",
                                            cursor: "pointer",
                                        }}
                                    >
                                        👁 Pré-visualizar como Gestor
                                    </button>
                                )}
                                {curso?.id && (
                                    <Link
                                        to={`/presentation?id=${curso.id}`}
                                        style={{
                                            padding: "11px 18px",
                                            borderRadius: "12px",
                                            border: "1px solid var(--rx-border-strong)",
                                            backgroundColor: "var(--rx-bg-subtle)",
                                            color: "var(--rx-text-primary)",
                                            fontWeight: "700",
                                            fontSize: "0.9rem",
                                            textDecoration: "none",
                                        }}
                                    >
                                        Ver Detalhes do Curso
                                    </Link>
                                )}
                                <Link
                                    to="/selecaoCurso"
                                    style={{
                                        padding: "11px 18px",
                                        borderRadius: "12px",
                                        border: "1px solid var(--rx-border-subtle)",
                                        backgroundColor: "transparent",
                                        color: "var(--rx-text-muted)",
                                        fontWeight: "600",
                                        fontSize: "0.9rem",
                                        textDecoration: "none",
                                    }}
                                >
                                    ← Voltar para Seleção de Cursos
                                </Link>
                            </div>
                        </div>
                    ) : cursoBloqueadoPorValidade ? (
                        <div
                            style={{
                                padding: "32px 24px",
                                borderRadius: "18px",
                                border: "1px solid var(--rx-red-border)",
                                backgroundColor: "var(--rx-red-soft)",
                                color: "var(--rx-red-text)",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                                gap: "12px",
                            }}
                        >
                            <h2 style={{ margin: 0, fontSize: "1.25rem", color: "var(--rx-red-text)" }}>
                                Turma indisponível para acesso
                            </h2>
                            <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: "1.5" }}>
                                {erroTurma || validadeCurso?.resumo}
                            </p>
                            <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--rx-red-text)" }}>
                                Para evitar cursos abertos por tempo indeterminado, cada turma possui um período definido de conclusão. Caso precise de prorrogação ou nova turma, fale com o gestor da sua empresa.
                            </p>
                            <Link
                                to={modoBiblioteca ? "/biblioteca" : "/selecaoCurso"}
                                style={{
                                    marginTop: "6px",
                                    padding: "10px 18px",
                                    borderRadius: "10px",
                                    backgroundColor: "var(--rx-bg-inverse)",
                                    color: "#FFFFFF",
                                    fontWeight: "700",
                                    fontSize: "0.9rem",
                                    textDecoration: "none",
                                }}
                            >
                                {modoBiblioteca ? "← Voltar para Biblioteca" : "← Voltar para Cursos"}
                            </Link>
                        </div>
                    ) : (
                    <>
                    <div className={Style.chips}>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "original" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("original")}
                        >
                            Vídeo
                        </button>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "organizacao" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("organizacao")}
                        >
                            Apresentação
                        </button>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "revisao" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("revisao")}
                        >
                            Resumo
                        </button>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "documentacao" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("documentacao")}
                        >
                            Documentação
                        </button>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "tutor" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("tutor")}
                        >
                            Tutor IA
                        </button>
                        <button
                            type="button"
                            className={`${Style.chip} ${abaEfetiva === "fixacao" ? Style.chipActive : ""}`}
                            onClick={() => alternarAba("fixacao")}
                        >
                            Fixação
                        </button>
                    </div>

                    {carregando ? (
                        <p className={Style.lessonDescription}>Carregando conteúdo da aula...</p>
                    ) : !recursoAtual ? (
                        <p className={Style.lessonDescription}>Nenhuma aula cadastrada neste curso ainda.</p>
                    ) : (
                        <>
                            {/* 1. CONTEÚDO EM VÍDEO: DESKTOP + MOBILE */}
                            {abaEfetiva === "original" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>

                                    {temVideoOriginalMomento && (
                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "20px" }}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMidiaReproduzindo(false);
                                                    setModoVideo("original");
                                                }}
                                                style={{
                                                    padding: "8px 18px",
                                                    borderRadius: "10px",
                                                    border: modoVideo === "original" ? "2px solid var(--rx-accent)" : "1px solid var(--rx-border-strong)",
                                                    backgroundColor: modoVideo === "original" ? "var(--rx-green-soft)" : "var(--rx-bg-surface)",
                                                    color: modoVideo === "original" ? "var(--rx-green-text)" : "var(--rx-text-secondary)",
                                                    fontWeight: "700",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Desktop
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMidiaReproduzindo(false);
                                                    setModoVideo("short");
                                                }}
                                                style={{
                                                    padding: "8px 18px",
                                                    borderRadius: "10px",
                                                    border: modoVideo === "short" ? "2px solid var(--rx-accent)" : "1px solid var(--rx-border-strong)",
                                                    backgroundColor: modoVideo === "short" ? "var(--rx-green-soft)" : "var(--rx-bg-surface)",
                                                    color: modoVideo === "short" ? "var(--rx-green-text)" : "var(--rx-text-secondary)",
                                                    fontWeight: "700",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Mobile
                                            </button>
                                        </div>
                                    )}

                                    <div className={ehVideoVertical ? Style.lessonStage : undefined}>
                                        <div className={Style.mediaColumn}>
                                            {modoVideo === "original" && temVideoOriginalMomento ? (
                                                <PlayerRecorteOriginal
                                                    key={`orig_masked_${recursoAtual.id}`}
                                                    src={urlMidia(recursoAtual.urlVideoOriginal)}
                                                    tempoIni={tempoIni}
                                                    tempoFim={tempoFim}
                                                    textoLegenda={obterTextoLegendaAula(recursoAtual)}
                                                    tempoInicial={
                                                        salvarProgressoVideoAtivo
                                                            ? tempoVideoPorAula[recursoAtual.id] || 0
                                                            : 0
                                                    }
                                                    salvarProgressoAutomaticamente={salvarProgressoVideoAtivo}
                                                    aoAlterarReproducao={setMidiaReproduzindo}
                                                    aoSalvarTempo={(seg, forcar) =>
                                                        salvarTempoVideoAula(recursoAtual.id, seg, forcar)
                                                    }
                                                />
                                            ) : temArquivoVideoSimples ? (
                                                <PlayerVideoSimples
                                                    key={`short_${recursoAtual.id}`}
                                                    src={urlMidia(recursoAtual.urlArquivo)}
                                                    ehVideoVertical={ehVideoVertical}
                                                    mostrarAtalhos={modoVideo !== "short" && !ehVideoVertical}
                                                    textoLegenda={obterTextoLegendaAula(recursoAtual)}
                                                    tempoInicial={
                                                        salvarProgressoVideoAtivo
                                                            ? tempoVideoPorAula[recursoAtual.id] || 0
                                                            : 0
                                                    }
                                                    salvarProgressoAutomaticamente={salvarProgressoVideoAtivo}
                                                    aoAlterarReproducao={setMidiaReproduzindo}
                                                    aoSalvarTempo={(seg, forcar) =>
                                                        salvarTempoVideoAula(recursoAtual.id, seg, forcar)
                                                    }
                                                />
                                            ) : recursoAtual.urlArquivo &&
                                              recursoAtual.urlArquivo.toLowerCase().endsWith(".pdf") ? (
                                                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "15px" }}>
                                                    <iframe
                                                        src={urlMidia(recursoAtual.urlArquivo)}
                                                        style={{ width: "100%", height: "560px", border: "1px solid var(--rx-border-strong)", borderRadius: "12px" }}
                                                        title={recursoAtual.titulo}
                                                    />
                                                    <a
                                                        href={urlMidia(recursoAtual.urlArquivo)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={aoInteragirDownloadPdf}
                                                        style={{ alignSelf: "flex-start", padding: "12px 20px", background: "var(--rx-primary)", color: "#fff", borderRadius: "8px", textDecoration: "none", fontWeight: "bold" }}
                                                    >
                                                        📥 Baixar PDF
                                                    </a>
                                                </div>
                                            ) : (
                                                <div className={Style.videoPlayer}>
                                                    <img className={Style.Thumb} src={pythonCover} alt="Capa da aula" />
                                                </div>
                                            )}
                                        </div>

                                        <div className={Style.infoColumn} style={{ marginTop: ehVideoVertical ? 0 : "20px" }}>
                                            {obterTextoApoioUnificado(recursoAtual) && (
                                                <p className={Style.lessonDescription}>
                                                    {obterTextoApoioUnificado(recursoAtual)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 2. APRESENTAÇÃO COMPLETA (.PDF) DESTA AULA */}
                            {abaEfetiva === "organizacao" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>
                                    {urlSlidesAula ? (
                                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                            <iframe
                                                key={`pdf_slides_${recursoAtual.id}`}
                                                src={urlMidia(urlSlidesAula)}
                                                style={{
                                                    width: "100%",
                                                    height: "520px",
                                                    border: "1px solid var(--rx-border-strong)",
                                                    borderRadius: "12px",
                                                    background: "var(--rx-bg-surface)"
                                                }}
                                                title={`Apresentação PDF - ${recursoAtual.titulo}`}
                                            />
                                            <div>
                                                <a
                                                    href={urlMidia(urlSlidesAula)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={aoInteragirDownloadPdf}
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "12px 22px",
                                                        background: "var(--rx-primary)",
                                                        color: "#fff",
                                                        borderRadius: "10px",
                                                        textDecoration: "none",
                                                        fontWeight: "bold"
                                                    }}
                                                >
                                                    📄 Baixar Apresentação em PDF
                                                </a>
                                            </div>
                                        </div>
                                    ) : (
                                        <SlidesTextoFallback
                                            key={`slides_txt_${recursoAtual.id}`}
                                            topicosSlides={recursoAtual.topicosSlides}
                                            conteudoTexto={recursoAtual.conteudoTexto}
                                        />
                                    )}
                                </div>
                            )}

                            {/* 3. RESUMO: PDF DO RESUMO ACIMA + ÁUDIO NO MEIO + BOTÃO DE BAIXAR ABAIXO */}
                            {abaEfetiva === "revisao" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>

                                    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                                        {urlPdfResumoAula ? (
                                            <iframe
                                                key={`pdf_res_${recursoAtual.id}`}
                                                src={urlMidia(urlPdfResumoAula)}
                                                style={{
                                                    width: "100%",
                                                    height: "520px",
                                                    border: "1px solid var(--rx-border-strong)",
                                                    borderRadius: "12px",
                                                    background: "var(--rx-bg-surface)"
                                                }}
                                                title={`Resumo PDF - ${recursoAtual.titulo}`}
                                            />
                                        ) : (
                                            <ResumoTextoFallback
                                                key={`resumo_txt_${recursoAtual.id}`}
                                                resumoAula={recursoAtual.resumoAula}
                                                conteudoTexto={recursoAtual.conteudoTexto}
                                            />
                                        )}

                                        {urlAudioAula && (
                                            <div
                                                style={{
                                                    padding: "14px 18px",
                                                    background: "var(--rx-bg-subtle)",
                                                    borderRadius: "12px",
                                                    border: "1px solid var(--rx-border-subtle)"
                                                }}
                                            >
                                                <h4 style={{ margin: "0 0 8px", color: "var(--rx-text-primary)" }}>
                                                    🎧 Ouvir Resumo Narrado desta Aula:
                                                </h4>
                                                <audio
                                                    key={`audio_${recursoAtual.id}`}
                                                    controls
                                                    onPlay={() => setMidiaReproduzindo(true)}
                                                    onPause={() => setMidiaReproduzindo(false)}
                                                    onEnded={() => setMidiaReproduzindo(false)}
                                                    src={urlMidia(urlAudioAula)}
                                                    style={{ width: "100%", maxWidth: "480px" }}
                                                />
                                            </div>
                                        )}

                                        {urlPdfResumoAula && (
                                            <div>
                                                <a
                                                    href={urlMidia(urlPdfResumoAula)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={aoInteragirDownloadPdf}
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "12px 22px",
                                                        background: "var(--rx-primary)",
                                                        color: "#fff",
                                                        borderRadius: "10px",
                                                        textDecoration: "none",
                                                        fontWeight: "bold"
                                                    }}
                                                >
                                                    📄 Baixar Resumo em PDF
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* 4. DOCUMENTAÇÃO COMPLETA EM PDF DESTA AULA */}
                            {abaEfetiva === "documentacao" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>
                                    {urlPdfTranscricaoAula ? (
                                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                                            <iframe
                                                key={`pdf_tr_${recursoAtual.id}`}
                                                src={urlMidia(urlPdfTranscricaoAula)}
                                                style={{
                                                    width: "100%",
                                                    height: "520px",
                                                    border: "1px solid var(--rx-border-strong)",
                                                    borderRadius: "12px",
                                                    background: "var(--rx-bg-surface)"
                                                }}
                                                title={`Documentação PDF - ${recursoAtual.titulo}`}
                                            />
                                            <div>
                                                <a
                                                    href={urlMidia(urlPdfTranscricaoAula)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={aoInteragirDownloadPdf}
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "12px 22px",
                                                        background: "var(--rx-primary)",
                                                        color: "#fff",
                                                        borderRadius: "10px",
                                                        textDecoration: "none",
                                                        fontWeight: "bold"
                                                    }}
                                                >
                                                    📄 Baixar Documentação em PDF
                                                </a>
                                            </div>
                                        </div>
                                    ) : (
                                        <DocumentacaoTextoFallback
                                            key={`doc_txt_${recursoAtual.id}`}
                                            transcricaoCompleta={recursoAtual.transcricaoCompleta}
                                            resumoAula={recursoAtual.resumoAula}
                                            conteudoTexto={recursoAtual.conteudoTexto}
                                        />
                                    )}
                                </div>
                            )}

                            {/* 5. TUTOR IA: CHAT CONTEXTUAL SOBRE ESTA AULA */}
                            {abaEfetiva === "tutor" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>
                                    <TutorIaAula
                                        key={`tutor_${recursoAtual.id}`}
                                        cursoId={curso?.id}
                                        recursoId={recursoAtual.id}
                                        tituloAula={recursoAtual.titulo}
                                        urlBackend={URL_BACKEND}
                                        mensagens={conversasTutorPorAula[recursoAtual.id] || []}
                                        onAlterarMensagens={(mensagensOuUpdater) => {
                                            const rid = recursoAtual.id;
                                            setConversasTutorPorAula((prev) => {
                                                const atuais = prev[rid] || [];
                                                const proximas =
                                                    typeof mensagensOuUpdater === "function"
                                                        ? mensagensOuUpdater(atuais)
                                                        : mensagensOuUpdater;
                                                return { ...prev, [rid]: proximas };
                                            });
                                        }}
                                        aoRevisarConteudo={aoInteragirTutor}
                                    />
                                </div>
                            )}

                            {/* 6. FIXAÇÃO: QUIZ ESPECÍFICO DESTA AULA */}
                            {abaEfetiva === "fixacao" && (
                                <div>
                                    <h1 className={Style.lessonTitle}>
                                        {indiceAtual + 1}. {recursoAtual.titulo}
                                    </h1>
                                    <Quiz
                                        key={`${recursoAtual.id}_${fixacaoSessaoKey}_${modoBiblioteca ? "bib" : "curso"}`}
                                        cursoId={curso?.id}
                                        recursoId={recursoAtual.id}
                                        tituloAula={recursoAtual.titulo}
                                        modoPraticaLivre={modoBiblioteca}
                                        bloqueado={estaBloqueadoAtual}
                                        tentativasMax={tentativasMaxCurso}
                                        errosConsecutivos={errosAtualAula}
                                        notaAtualCurso={conclusaoInfo.notaAtual}
                                        notaMinimaCurso={conclusaoInfo.notaMinima}
                                        exigeNotaMinima={modoBiblioteca ? false : conclusaoInfo.exigeMedia}
                                        totalTentativasCurso={modoBiblioteca ? 0 : resumoMatricula.totalTentativasQuiz}
                                        pendenteMediaCurso={modoBiblioteca ? false : conclusaoInfo.pendenteMedia}
                                        perguntasVistas={
                                            modoBiblioteca
                                                ? perguntasVistasBiblioteca[recursoAtual.id] || []
                                                : perguntasVistasPorAula[recursoAtual.id] || []
                                        }
                                        aoRegistrarPergunta={(txt) => {
                                            if (modoBiblioteca) {
                                                if (!recursoAtual?.id || !txt) return;
                                                setPerguntasVistasBiblioteca((prev) => {
                                                    const atuais = prev[recursoAtual.id] || [];
                                                    if (atuais.includes(txt)) return prev;
                                                    return {
                                                        ...prev,
                                                        [recursoAtual.id]: [...atuais, txt].slice(-15),
                                                    };
                                                });
                                                return;
                                            }
                                            registrarPerguntaVista(recursoAtual.id, txt);
                                        }}
                                        aoAcertarQuiz={
                                            modoBiblioteca
                                                ? undefined
                                                : () => marcarAulaComoConcluida(recursoAtual.id)
                                        }
                                        aoErrarQuiz={
                                            modoBiblioteca
                                                ? undefined
                                                : () => registrarErroQuiz(recursoAtual.id)
                                        }
                                        aoIrParaRecurso={(tab) => alternarAba(tab)}
                                        jaConcluida={modoBiblioteca ? false : aulasConcluidas.includes(recursoAtual.id)}
                                        temProximaAula={!modoBiblioteca && indiceAtual >= 0 && indiceAtual < recursosDoCurso.length - 1}
                                        aoIrParaProximaAula={irParaProximaAula}
                                        aoReportarErro={(infoQuestao) => abrirModalReporte("fixacao", infoQuestao)}
                                    />
                                </div>
                            )}

                            {abaEfetiva !== "fixacao" && (
                                <div className={Style.navButtonsRow} style={{ marginTop: "20px" }}>
                                    {!modoBiblioteca && (
                                        <button
                                            type="button"
                                            className={Style.navBtn}
                                            onClick={irParaAulaAnterior}
                                            disabled={indiceAtual <= 0}
                                        >
                                            ← Aula Anterior
                                        </button>
                                    )}
                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginLeft: "auto" }}>
                                        <button
                                            type="button"
                                            className={`${Style.navBtn} ${Style.navBtnPrimary}`}
                                            onClick={() => alternarAba("fixacao")}
                                        >
                                            {modoBiblioteca
                                                ? "Praticar Fixação (sem nota) →"
                                                : "Confirmar o que aprendi →"}
                                        </button>
                                        {!modoBiblioteca &&
                                            indiceAtual >= 0 &&
                                            indiceAtual < recursosDoCurso.length - 1 &&
                                            aulaDesbloqueada(indiceAtual + 1) && (
                                                <button
                                                    type="button"
                                                    className={Style.navBtn}
                                                    onClick={irParaProximaAula}
                                                >
                                                    Próxima Aula →
                                                </button>
                                            )}
                                    </div>
                                </div>
                            )}

                            {/* BARRA INFERIOR: ANOTAÇÕES RECOLHIDA À ESQUERDA + AVALIAR / REPORTAR / FAVORITAR À DIREITA */}
                            <div className={Style.lessonBottomWrap}>
                                <div className={Style.lessonBottomBar}>
                                    <button
                                        type="button"
                                        className={`${Style.toolBtn} ${
                                            anotacoesAbertasPorAula[recursoAtual.id]
                                                ? Style.toolBtnActive
                                                : ""
                                        }`}
                                        onClick={() => alternarAnotacoesAula(recursoAtual.id)}
                                        aria-expanded={Boolean(anotacoesAbertasPorAula[recursoAtual.id])}
                                    >
                                        Minhas Anotações
                                        {(notasMapa[String(recursoAtual.id)]?.texto || "").trim()
                                            ? " • Salva"
                                            : ""}
                                        {anotacoesAbertasPorAula[recursoAtual.id] ? " ▴" : " ▾"}
                                    </button>

                                    <div className={Style.lessonBottomRight}>
                                        <button
                                            type="button"
                                            className={`${Style.toolBtn} ${
                                                avaliacoesAlunoPorAula[recursoAtual.id]?.nota
                                                    ? Style.toolBtnActive
                                                    : ""
                                            }`}
                                            onClick={() => setMostrarModalAvaliacao(true)}
                                        >
                                            {avaliacoesAlunoPorAula[recursoAtual.id]?.nota
                                                ? `⭐ ${avaliacoesAlunoPorAula[recursoAtual.id].nota}/5 • Avaliada`
                                                : "☆ Avaliar aula"}
                                        </button>
                                        <button
                                            type="button"
                                            className={`${Style.toolBtn} ${Style.reportToolBtn}`}
                                            onClick={() => abrirModalReporte(abaEfetiva)}
                                        >
                                            ⚑ Reportar erro
                                        </button>
                                        <button
                                            type="button"
                                            className={`${Style.toolBtn} ${
                                                favoritas.some((f) => f.recursoId === recursoAtual.id)
                                                    ? Style.favBtnActive
                                                    : ""
                                            }`}
                                            onClick={handleAlternarFavorita}
                                        >
                                            {favoritas.some((f) => f.recursoId === recursoAtual.id)
                                                ? "★ Favoritada"
                                                : "☆ Favoritar aula"}
                                        </button>
                                    </div>
                                </div>

                                {Boolean(anotacoesAbertasPorAula[recursoAtual.id]) && (
                                    <div className={Style.notesCard}>
                                        <div className={Style.notesHeader}>
                                            <h4 className={Style.notesTitle}>
                                                Minhas Anotações — Aula {indiceAtual + 1}
                                            </h4>
                                            <span className={Style.notesStatus}>
                                                {(notasMapa[String(recursoAtual.id)]?.texto || "").trim()
                                                    ? "✓ Salvo automaticamente"
                                                    : "Salvo no seu perfil"}
                                            </span>
                                        </div>
                                        <textarea
                                            className={Style.notesTextarea}
                                            placeholder="Anote pontos importantes desta aula para revisar antes do Quiz ou consultar em Meu Aprendizado..."
                                            value={notasMapa[String(recursoAtual.id)]?.texto || ""}
                                            onChange={(e) => handleAlterarNota(e.target.value)}
                                        />
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                    </>
                    )}
                </section>
            </div>

            {mostrarCertificado && (
                <CertificadoModal
                    curso={curso}
                    usuario={usuarioLogado}
                    matriculaId={resumoMatricula.matriculaId}
                    notaFinal={
                        resumoMatricula.totalTentativasQuiz > 0
                            ? conclusaoInfo.notaAtual
                            : null
                    }
                    onFechar={() => setMostrarCertificado(false)}
                />
            )}

            {mostrarModalAvaliacao && recursoAtual && (
                <AvaliarAulaModal
                    key={`modal_av_${recursoAtual.id}_${avaliacoesAlunoPorAula[recursoAtual.id]?.atualizadoEm || "0"}`}
                    aberto
                    cursoId={curso?.id}
                    cursoTitulo={curso?.titulo}
                    recursoAtual={recursoAtual}
                    indiceAula={indiceAtual}
                    usuarioId={usuarioLogado?.id || null}
                    avaliacaoSalva={avaliacoesAlunoPorAula[recursoAtual.id] || null}
                    onFechar={() => setMostrarModalAvaliacao(false)}
                    onAvaliacaoSalva={(av) => {
                        if (!av?.recursoId) return;
                        setAvaliacoesAlunoPorAula((prev) => ({
                            ...prev,
                            [av.recursoId]: av,
                        }));
                    }}
                />
            )}

            {modalReporteContexto && recursoAtual && (
                <ReportarErroModal
                    key={`modal_rep_${recursoAtual.id}_${modalReporteContexto.abaOrigem}`}
                    aberto
                    cursoId={curso?.id}
                    cursoTitulo={curso?.titulo}
                    recursoAtual={recursoAtual}
                    indiceAula={indiceAtual}
                    abaOrigem={modalReporteContexto.abaOrigem}
                    enunciadoQuestao={modalReporteContexto.enunciadoQuestao}
                    reportesDaAula={reportesAlunoNoCurso.filter(
                        (rep) => String(rep.recursoId) === String(recursoAtual.id)
                    )}
                    usuarioId={usuarioLogado?.id || null}
                    onFechar={() => setModalReporteContexto(null)}
                    onEnviado={(novoReporte) => {
                        if (!novoReporte) return;
                        setReportesAlunoNoCurso((prev) => [novoReporte, ...prev]);
                    }}
                />
            )}

            <Footer />
        </div>
    );
}

export default Course;
