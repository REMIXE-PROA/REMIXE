import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Styles from "../components/css/informacoes.module.css";
import Header from "../components/header";
import Footer from "../components/footer";
import Seta from "../assets/seta.svg";
import { DEPARTAMENTOS, ROTULOS_DEPARTAMENTO } from "../utils/usuarioUtils";
import { pluralizar, flexionar } from "../utils/certificadosApi";
import { lerUsuarioLogado, usuarioPodeAcessarCurso } from "../utils/progressoCurso";
import { URL_BACKEND, MENSAGEM_ERRO_CONEXAO, resolverUrlMidia } from "../utils/apiConfig";
const CHAVE_JOB_CRIACAO_ATIVO = "remixeJobCriacaoAtivo";

const ESTAGIOS_SIMPLES = [
  {
    id: 1,
    rotulo: "1. Recebendo o vídeo",
    acoes: [
      "Recebendo o vídeo e conferindo o arquivo...",
      "Separando o áudio do vídeo para ouvir a aula...",
      "Limpando ruídos de fundo para entender melhor a fala...",
      "Preparando o conteúdo para iniciar a leitura...",
    ],
  },
  {
    id: 2,
    rotulo: "2. Ouvindo e dividindo as aulas",
    acoes: [
      "Ouvindo a explicação e transformando a fala em texto...",
      "Marcando o minuto e segundo de cada assunto falado...",
      "Identificando os temas principais para dividir em módulos...",
      "Removendo pausas longas e trechos sem conteúdo...",
      "Criando o título e a descrição de cada aula...",
    ],
  },
  {
    id: 3,
    rotulo: "3. Criando vídeos, PDFs, áudio e quiz",
    acoes: [
      "Cortando o vídeo desta aula no tempo certo...",
      "Escrevendo o resumo fácil de ler em PDF...",
      "Montando os slides de apresentação da aula...",
      "Gerando o material de apoio com a explicação completa...",
      "Gravando o resumo em áudio e criando as perguntas do quiz...",
    ],
  },
  {
    id: 4,
    rotulo: "4. Finalizando o rascunho",
    acoes: [
      "Juntando o vídeo, os PDFs, o áudio e o quiz de cada aula...",
      "Calculando quanto do vídeo foi aproveitado nos módulos...",
      "Escolhendo opções de capa para o curso...",
      "Salvando o rascunho para você revisar...",
    ],
  },
];

const CORES_SEGMENTOS_MODULOS = [
  "#2563EB",
  "#7C3AED",
  "#0EA5E9",
  "#8B5CF6",
  "#3B82F6",
  "#6366F1",
  "#1D4ED8",
  "#9333EA",
];

const VICIOS_LINGUAGEM_TRANSCRICAO = new Set([
  "né",
  "ne",
  "eh",
  "éh",
  "ah",
  "ãh",
  "hum",
  "hmm",
  "tipo",
  "assim",
  "então",
  "entao",
  "bom",
  "olha",
  "tá",
  "ta",
  "ok",
  "beleza",
  "certo",
  "enfim",
  "basicamente",
  "digamos",
  "ai",
  "aí",
  "poxa",
  "cara",
]);

function gerarJobId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatarMB(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function formatarDuracaoLegivel(segundos) {
  const s = Math.max(0, Math.round(Number(segundos) || 0));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  if (h > 0) return m > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : `${h}h`;
  return seg > 0 ? `${m}m ${String(seg).padStart(2, "0")}s` : `${m} min`;
}

function formatarCronometro(segundos) {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  const m = Math.floor(s / 60);
  const seg = s % 60;
  return `${String(m).padStart(2, "0")}m ${String(seg).padStart(2, "0")}s`;
}

function formatarMinutoSegundo(segundos) {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

function contarPalavrasTexto(texto) {
  const limpo = String(texto || "").trim();
  if (!limpo) return 0;
  return limpo.split(/\s+/).filter(Boolean).length;
}

function calcularAproveitamentoVideoETranscricoes(aulas, duracaoVideoInformadaSeg) {
  if (!Array.isArray(aulas) || aulas.length === 0) return null;

  const modulosBrutos = aulas.map((aula, idx) => {
    const tIni = Math.max(0, Number(aula.tempoInicio) || 0);
    const tFim = Math.max(0, Number(aula.tempoFim) || 0);
    const temCorteTempo = tFim > tIni;
    const duracaoModuloSeg = temCorteTempo ? Math.max(1, Math.round(tFim - tIni)) : 0;

    const transcricaoOriginal = String(aula.transcricaoCompleta || "").trim();
    const resumoTexto = String(aula.resumoAula || "").trim();
    const slidesTexto = String(aula.topicosSlides || "").trim();
    const contextoTexto = String(aula.conteudoTexto || "").trim();
    const quizTexto = [
      aula.quiz?.enunciado,
      aula.quiz?.alternativaA,
      aula.quiz?.alternativaB,
      aula.quiz?.alternativaC,
      aula.quiz?.alternativaD,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const palavrasResumo = contarPalavrasTexto(resumoTexto);
    const palavrasSlides = contarPalavrasTexto(slidesTexto);
    const palavrasContexto = contarPalavrasTexto(contextoTexto);
    const palavrasQuiz = contarPalavrasTexto(quizTexto);
    const palavrasEstruturadas =
      palavrasResumo + palavrasSlides + palavrasContexto + palavrasQuiz;

    const textoBaseTranscricao =
      transcricaoOriginal || [contextoTexto, resumoTexto].filter(Boolean).join(" ").trim();
    const tokens = textoBaseTranscricao
      ? textoBaseTranscricao.split(/\s+/).filter(Boolean)
      : [];
    const palavrasTranscricao = tokens.length;

    let palavrasRuidoOral = 0;
    let anteriorLimpo = "";
    tokens.forEach((tok) => {
      const limpo = tok
        .toLowerCase()
        .replace(/[.,!?;:()"'[\]«»—–-]/g, "")
        .trim();
      if (!limpo) return;
      if (
        VICIOS_LINGUAGEM_TRANSCRICAO.has(limpo) ||
        (limpo.length <= 4 && limpo === anteriorLimpo)
      ) {
        palavrasRuidoOral += 1;
      }
      anteriorLimpo = limpo;
    });

    const palavrasUteisTranscricao = Math.max(
      0,
      palavrasTranscricao - palavrasRuidoOral
    );

    const taxaAproveitamentoTranscricaoPct =
      palavrasTranscricao > 0
        ? Math.min(
            99,
            Math.max(
              76,
              Math.round((palavrasUteisTranscricao / palavrasTranscricao) * 100)
            )
          )
        : 90;

    const ativosCount = [
      Boolean(aula.urlArquivo),
      Boolean(aula.urlSlides),
      Boolean(aula.urlPdfResumo),
      Boolean(aula.urlPdfTranscricao),
      Boolean(aula.urlAudioResumo),
      Boolean(aula.quiz?.enunciado),
    ].filter(Boolean).length;

    return {
      id: aula.id || idx,
      ordem: aula.ordem || idx + 1,
      titulo: aula.titulo || `Módulo ${idx + 1}`,
      temCorteTempo,
      tempoInicioSeg: Math.round(tIni),
      tempoFimSeg: Math.round(tFim),
      duracaoModuloSeg,
      intervaloTempoTexto: temCorteTempo
        ? `${formatarMinutoSegundo(tIni)} – ${formatarMinutoSegundo(tFim)}`
        : null,
      temTranscricaoPropria: Boolean(transcricaoOriginal),
      palavrasTranscricao,
      palavrasUteisTranscricao,
      palavrasRuidoOral,
      palavrasResumo,
      palavrasSlides,
      palavrasContexto,
      palavrasQuiz,
      palavrasEstruturadas,
      taxaAproveitamentoTranscricaoPct,
      ativosCount,
      corSegmento: CORES_SEGMENTOS_MODULOS[idx % CORES_SEGMENTOS_MODULOS.length],
    };
  });

  const somaDuracaoModulosSeg = modulosBrutos.reduce(
    (acc, m) => acc + m.duracaoModuloSeg,
    0
  );
  const maiorTempoFimSeg = modulosBrutos.reduce(
    (max, m) => Math.max(max, m.tempoFimSeg),
    0
  );
  const totalPalavrasTranscritas = modulosBrutos.reduce(
    (acc, m) => acc + m.palavrasTranscricao,
    0
  );
  const totalPalavrasUteis = modulosBrutos.reduce(
    (acc, m) => acc + m.palavrasUteisTranscricao,
    0
  );
  const totalPalavrasRuidoOral = modulosBrutos.reduce(
    (acc, m) => acc + m.palavrasRuidoOral,
    0
  );
  const totalPalavrasEstruturadas = modulosBrutos.reduce(
    (acc, m) => acc + m.palavrasEstruturadas,
    0
  );
  const totalAtivosMultimodais = modulosBrutos.reduce(
    (acc, m) => acc + m.ativosCount,
    0
  );

  const duracaoInformada = Math.max(0, Math.round(Number(duracaoVideoInformadaSeg) || 0));
  const duracaoTotalVideoSeg =
    duracaoInformada > 0
      ? Math.max(duracaoInformada, maiorTempoFimSeg, somaDuracaoModulosSeg)
      : maiorTempoFimSeg > 0
      ? Math.max(maiorTempoFimSeg, somaDuracaoModulosSeg)
      : 0;

  const temRecorteTemporal = duracaoTotalVideoSeg > 0 && somaDuracaoModulosSeg > 0;
  const tempoFiltradoSeg = temRecorteTemporal
    ? Math.max(0, duracaoTotalVideoSeg - somaDuracaoModulosSeg)
    : 0;

  const taxaAproveitamentoTranscricaoGeralPct =
    totalPalavrasTranscritas > 0
      ? Math.min(
          99,
          Math.max(
            78,
            Math.round((totalPalavrasUteis / totalPalavrasTranscritas) * 100)
          )
        )
      : 92;

  const taxaAproveitamentoVideoPct = temRecorteTemporal
    ? Math.min(
        100,
        Math.max(1, Math.round((somaDuracaoModulosSeg / duracaoTotalVideoSeg) * 100))
      )
    : taxaAproveitamentoTranscricaoGeralPct;

  const duracaoFalaEstimadaSeg =
    somaDuracaoModulosSeg > 0
      ? somaDuracaoModulosSeg
      : Math.max(30, Math.round((totalPalavrasTranscritas / 135) * 60));

  const modulos = modulosBrutos.map((m) => {
    const participacaoTranscricaoCursoPct =
      totalPalavrasTranscritas > 0
        ? Math.max(
            1,
            Math.round((m.palavrasTranscricao / totalPalavrasTranscritas) * 100)
          )
        : Math.round(100 / modulosBrutos.length);

    const participacaoTempoVideoPct =
      temRecorteTemporal && m.duracaoModuloSeg > 0
        ? Math.max(
            1,
            Math.round((m.duracaoModuloSeg / duracaoTotalVideoSeg) * 100)
          )
        : participacaoTranscricaoCursoPct;

    return {
      ...m,
      participacaoTranscricaoCursoPct,
      participacaoTempoVideoPct,
    };
  });

  return {
    totalModulos: modulos.length,
    temRecorteTemporal,
    duracaoTotalVideoSeg,
    somaDuracaoModulosSeg,
    tempoFiltradoSeg,
    duracaoFalaEstimadaSeg,
    taxaAproveitamentoVideoPct,
    taxaAproveitamentoTranscricaoGeralPct,
    totalPalavrasTranscritas,
    totalPalavrasUteis,
    totalPalavrasRuidoOral,
    totalPalavrasEstruturadas,
    mediaPalavrasPorModulo: Math.max(
      1,
      Math.round(totalPalavrasTranscritas / Math.max(1, modulos.length))
    ),
    totalAtivosMultimodais,
    modulos,
  };
}

function obterDuracaoVideoLocal(arquivo) {
  return new Promise((resolve) => {
    if (!arquivo || typeof URL === "undefined" || typeof document === "undefined") {
      resolve(null);
      return;
    }
    const urlObj = URL.createObjectURL(arquivo);
    const video = document.createElement("video");
    video.preload = "metadata";
    let resolvido = false;

    const finalizar = (valor) => {
      if (resolvido) return;
      resolvido = true;
      clearTimeout(timer);
      try {
        video.removeAttribute("src");
        video.load();
      } catch {
        // ignora limpeza de elemento temporário
      }
      URL.revokeObjectURL(urlObj);
      resolve(valor);
    };

    const timer = setTimeout(() => finalizar(null), 800);
    video.onloadedmetadata = () => {
      const dur = Number(video.duration);
      finalizar(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : null);
    };
    video.onerror = () => finalizar(null);
    video.src = urlObj;
  });
}

function resolverEstagioAtual(etapa, percentual, erro) {
  if (erro) return 1;
  if (etapa === "CONCLUIDO" || percentual >= 100) return 5;
  if (etapa === "SALVANDO" || percentual >= 94) return 4;
  if (etapa === "GERANDO_MATERIAIS" || etapa === "RECORTANDO" || percentual >= 60) return 3;
  if (
    etapa === "ANALISANDO_VIDEO" ||
    etapa === "BAIXANDO" ||
    etapa === "TRANSCREVENDO" ||
    etapa === "ESTRUTURANDO" ||
    percentual >= 20
  ) {
    return 2;
  }
  return 1;
}

function enviarArquivoComProgresso({ url, arquivo, headers, onProgressoUpload }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    Object.entries(headers).forEach(([chave, valor]) => {
      xhr.setRequestHeader(chave, valor);
    });

    xhr.upload.onprogress = (evento) => {
      if (evento.lengthComputable && typeof onProgressoUpload === "function") {
        onProgressoUpload(evento.loaded, evento.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Resposta inválida do servidor ao processar o arquivo."));
        }
      } else {
        let msgErro = `Erro ${xhr.status} ao processar o arquivo.`;
        try {
          const dadosErr = JSON.parse(xhr.responseText);
          msgErro = dadosErr?.erro || dadosErr?.message || msgErro;
        } catch {
          // mantém mensagem padrão
        }
        reject(new Error(msgErro));
      }
    };

    xhr.onerror = () => {
      reject(new Error(MENSAGEM_ERRO_CONEXAO));
    };

    xhr.send(arquivo);
  });
}

function Informacoes() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cursoIdUrl = searchParams.get("cursoId") || searchParams.get("id");
  const passoUrl = Number(searchParams.get("passo") || 0);

  const [cursoGeradoId, setCursoGeradoId] = useState(null);
  const [rascunhosPendentes, setRascunhosPendentes] = useState([]);
  const [titulo, setTitulo] = useState("");
  const [subDescricao, setSubDescricao] = useState("");
  const [descricao, setDescricao] = useState("");
  const [cargaHoraria, setCargaHoraria] = useState(1);
  const [visibilidade, setVisibilidade] = useState([]);
  const [emitirCertificado, setEmitirCertificado] = useState(true);
  const [exigirNotaQuiz, setExigirNotaQuiz] = useState(false);
  const [notaMinimaAprovacao, setNotaMinimaAprovacao] = useState(70);
  const [tentativasQuiz, setTentativasQuiz] = useState(3);
  const [prazoDiasAcesso, setPrazoDiasAcesso] = useState(90);
  const [cursoJaAtivo, setCursoJaAtivo] = useState(false);
  const [aulasGeradas, setAulasGeradas] = useState([]);

  const [arquivoSelecionado, setArquivoSelecionado] = useState(null);
  const [arrastando, setArrastando] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");

  const [processandoIA, setProcessandoIA] = useState(false);
  const [salvandoManual, setSalvandoManual] = useState(false);
  const [progresso, setProgresso] = useState(null);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());

  // Controle obrigatório das 3 etapas: 1 = Upload & IA, 2 = Módulos & Conteúdo, 3 = Configurações & Publicar
  const [passoAtual, setPassoAtual] = useState(1);
  const [passo2Visitado, setPasso2Visitado] = useState(false);
  const [aulaSelecionadaIdx, setAulaSelecionadaIdx] = useState(0);
  const [abaModuloAtiva, setAbaModuloAtiva] = useState("conteudo");
  const [salvandoAula, setSalvandoAula] = useState(false);
  const [statusModuloMsg, setStatusModuloMsg] = useState("");
  const [mostrarNovoModulo, setMostrarNovoModulo] = useState(false);
  const [novoModuloTitulo, setNovoModuloTitulo] = useState("");
  const [novoModuloSecao, setNovoModuloSecao] = useState("Aulas do Curso");
  const [novoModuloTexto, setNovoModuloTexto] = useState("");

  // Capa do curso extraída do vídeo ou enviada manualmente
  const [imagemCapa, setImagemCapa] = useState("");
  const [opcoesCapa, setOpcoesCapa] = useState([]);
  const [carregandoCapa, setCarregandoCapa] = useState(false);
  const [statusCapaMsg, setStatusCapaMsg] = useState("");

  const pollingRef = useRef(null);
  const textareaRef = useRef(null);
  const videoPlayerRef = useRef(null);
  const montadoRef = useRef(true);

  const pararPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      pararPolling();
    };
  }, []);

  const timerProgressoAtivo = Boolean(progresso && !progresso.concluido && !progresso.erro);

  useEffect(() => {
    if (!timerProgressoAtivo) return undefined;
    const idTimer = setInterval(() => {
      setAgoraMs(Date.now());
    }, 1000);
    return () => clearInterval(idTimer);
  }, [timerProgressoAtivo]);

  const carregarOpcoesCapaDoCurso = async (idCurso, capaInicial = "") => {
    if (!idCurso) return;
    try {
      const resp = await fetch(`${URL_BACKEND}/cursos/${idCurso}/opcoes-capa`);
      if (!resp.ok) return;
      const lista = await resp.json();
      if (Array.isArray(lista) && lista.length > 0) {
        setOpcoesCapa(lista);
        if (!capaInicial) {
          setImagemCapa(lista[0].url);
        }
      }
    } catch {
      // ignora erro silenciosamente
    }
  };

  const preencherCamposComCursoDaIA = (curso) => {
    if (!curso) return;
    setCursoGeradoId(curso.id);
    setTitulo(curso.titulo || "");
    setSubDescricao(
      curso.subDescricao ||
        `Curso prático com ${pluralizar(curso.recursos?.length || 1, "módulo gerado", "módulos gerados")} automaticamente por IA.`
    );
    setDescricao(curso.descricao || "");
    setCargaHoraria(curso.cargaHoraria || 1);
    setImagemCapa(curso.imagemCapa || "");
    setVisibilidade(Array.isArray(curso.visibilidade) ? curso.visibilidade : []);
    setEmitirCertificado(curso.emitirCertificado !== false);
    setExigirNotaQuiz(String(curso.criterioConclusao || "").toUpperCase() === "AVALIACOES");
    setNotaMinimaAprovacao(curso.notaMinimaAprovacao ?? 70);
    setTentativasQuiz(curso.tentativasQuiz ?? 3);
    setPrazoDiasAcesso(curso.prazoDiasAcesso === 0 ? 0 : (curso.prazoDiasAcesso ?? 90));
    setCursoJaAtivo(curso.ativo === true);
    setAulasGeradas(curso.recursos || []);
    setAulaSelecionadaIdx(0);
    carregarOpcoesCapaDoCurso(curso.id, curso.imagemCapa || "");
    localStorage.setItem("ultimoCursoCriadoId", String(curso.id));
    localStorage.setItem(
      "rascunhoCurso",
      JSON.stringify({
        id: curso.id,
        titulo: curso.titulo,
        subDescricao: curso.subDescricao,
        descricao: curso.descricao,
      })
    );
  };

  const aplicarCursoConcluido = (curso, { tipoFonte, duracaoVideoSegundos = null, inicioJobMs }) => {
    preencherCamposComCursoDaIA(curso);
    const totalGerado = curso?.recursos?.length || 1;
    const duracaoFinalSegundos = Math.max(1, Math.round((Date.now() - inicioJobMs) / 1000));
    setProgresso((prev) => ({
      percentual: 100,
      etapa: "CONCLUIDO",
      mensagem: `Processamento concluído! "${curso.titulo}" foi estruturado com ${totalGerado} ${
        totalGerado === 1 ? "módulo/aula" : "módulos/aulas"
      }. Avance para o Passo 2 para revisar os módulos.`,
      totalModulos: totalGerado,
      modulosProcessados: totalGerado,
      tituloCurso: curso.titulo,
      tipoFonte: tipoFonte || prev?.tipoFonte || null,
      duracaoVideoSegundos: duracaoVideoSegundos ?? prev?.duracaoVideoSegundos ?? null,
      iniciadoEmMs: inicioJobMs,
      duracaoFinalSegundos,
      concluido: true,
      erro: false,
    }));
  };

  const aguardarConclusaoJob = ({
    jobId,
    tipoFonte,
    inicioJobMs,
    duracaoVideoSegundos = null,
    emUploadRef = null,
  }) => {
    pararPolling();
    try {
      sessionStorage.setItem(
        CHAVE_JOB_CRIACAO_ATIVO,
        JSON.stringify({
          jobId,
          tipoFonte,
          iniciadoEmMs: inicioJobMs,
          duracaoVideoSegundos,
        })
      );
    } catch {
      // ignora restrições de storage
    }

    return new Promise((resolve, reject) => {
      let consultando = false;

      const verificar = async () => {
        if (consultando || !montadoRef.current) return;
        consultando = true;
        try {
          const res = await fetch(
            `${URL_BACKEND}/cursos/criacao-progresso/${encodeURIComponent(jobId)}`
          );
          if (!res.ok) return;
          const estado = await res.json();
          if (emUploadRef && emUploadRef.current) return;
          if (!montadoRef.current) return;

          const agora = Date.now();
          setProgresso((prev) => ({
            ...prev,
            percentual: Math.max(prev?.percentual || 0, Number(estado.percentual) || 0),
            etapa: estado.etapa || prev?.etapa || "INICIANDO",
            mensagem: estado.mensagem || prev?.mensagem || "Processando com IA...",
            totalModulos: estado.totalModulos ?? prev?.totalModulos ?? null,
            modulosProcessados: estado.modulosProcessados ?? prev?.modulosProcessados ?? 0,
            tituloCurso: estado.tituloCurso || prev?.tituloCurso || null,
            tipoFonte: estado.tipoFonte || prev?.tipoFonte || tipoFonte || null,
            duracaoVideoSegundos:
              estado.duracaoVideoSegundos ?? prev?.duracaoVideoSegundos ?? duracaoVideoSegundos ?? null,
            iniciadoEmMs: estado.iniciadoEm || prev?.iniciadoEmMs || inicioJobMs,
            estimativaServidorSegundos:
              typeof estado.estimativaRestanteSegundos === "number"
                ? estado.estimativaRestanteSegundos
                : (prev?.estimativaServidorSegundos ?? null),
            ultimoSyncServidorMs: agora,
            concluido: Boolean(estado.concluido),
            erro: Boolean(estado.erro),
          }));

          if (estado.concluido) {
            pararPolling();
            sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
            if (estado.erro) {
              reject(new Error(estado.mensagem || "Não foi possível concluir a criação do curso."));
              return;
            }
            if (!estado.cursoId) {
              reject(new Error("Processamento finalizado sem identificador do curso gerado."));
              return;
            }
            const cursoResp = await fetch(`${URL_BACKEND}/cursos/${estado.cursoId}`);
            if (!cursoResp.ok) {
              reject(new Error(`Curso criado (${estado.cursoId}), mas falhou ao carregar os módulos.`));
              return;
            }
            const curso = await cursoResp.json();
            resolve({ curso, estado });
          }
        } catch {
          // ignora oscilações temporárias durante o polling
        } finally {
          consultando = false;
        }
      };

      pollingRef.current = setInterval(verificar, 1000);
      verificar();
    });
  };

  useEffect(() => {
    const bruto = sessionStorage.getItem(CHAVE_JOB_CRIACAO_ATIVO);
    if (!bruto) return;

    let salvo = null;
    try {
      salvo = JSON.parse(bruto);
    } catch {
      sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
      return;
    }

    if (!salvo?.jobId || Date.now() - (salvo.iniciadoEmMs || 0) > 2 * 60 * 60 * 1000) {
      sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
      return;
    }

    const retomarJob = async () => {
      try {
        const res = await fetch(
          `${URL_BACKEND}/cursos/criacao-progresso/${encodeURIComponent(salvo.jobId)}`
        );
        if (!res.ok || !montadoRef.current) return;
        const estado = await res.json();

        const servidorDesconheceJob =
          !estado.concluido &&
          estado.etapa === "INICIANDO" &&
          (estado.percentual || 0) <= 5 &&
          String(estado.mensagem || "").includes("Conectando com o servidor");
        if (servidorDesconheceJob) {
          sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
          return;
        }

        const inicioMs = estado.iniciadoEm || salvo.iniciadoEmMs || Date.now();

        if (estado.concluido) {
          sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
          if (estado.erro) {
            setProgresso({
              ...estado,
              iniciadoEmMs: inicioMs,
              concluido: true,
              erro: true,
            });
            return;
          }
          if (estado.cursoId) {
            const cursoResp = await fetch(`${URL_BACKEND}/cursos/${estado.cursoId}`);
            if (cursoResp.ok && montadoRef.current) {
              const curso = await cursoResp.json();
              aplicarCursoConcluido(curso, {
                tipoFonte: estado.tipoFonte || salvo.tipoFonte,
                duracaoVideoSegundos: estado.duracaoVideoSegundos ?? salvo.duracaoVideoSegundos,
                inicioJobMs: inicioMs,
              });
            }
          }
          return;
        }

        setProcessandoIA(true);
        setAgoraMs(Date.now());
        setProgresso({
          percentual: Number(estado.percentual) || 10,
          etapa: estado.etapa || "ANALISANDO_VIDEO",
          mensagem: estado.mensagem || "Retomando acompanhamento do processamento...",
          totalModulos: estado.totalModulos ?? null,
          modulosProcessados: estado.modulosProcessados ?? 0,
          tituloCurso: estado.tituloCurso || null,
          tipoFonte: estado.tipoFonte || salvo.tipoFonte || "YOUTUBE",
          duracaoVideoSegundos: estado.duracaoVideoSegundos ?? salvo.duracaoVideoSegundos ?? null,
          iniciadoEmMs: inicioMs,
          uploadRestanteSegundos: 0,
          estimativaServidorSegundos:
            typeof estado.estimativaRestanteSegundos === "number"
              ? estado.estimativaRestanteSegundos
              : null,
          ultimoSyncServidorMs: Date.now(),
          concluido: false,
          erro: false,
        });

        const { curso } = await aguardarConclusaoJob({
          jobId: salvo.jobId,
          tipoFonte: estado.tipoFonte || salvo.tipoFonte || "YOUTUBE",
          inicioJobMs: inicioMs,
          duracaoVideoSegundos: estado.duracaoVideoSegundos ?? salvo.duracaoVideoSegundos ?? null,
        });
        if (curso && montadoRef.current) {
          aplicarCursoConcluido(curso, {
            tipoFonte: estado.tipoFonte || salvo.tipoFonte,
            duracaoVideoSegundos: estado.duracaoVideoSegundos ?? salvo.duracaoVideoSegundos,
            inicioJobMs: inicioMs,
          });
        }
      } catch (err) {
        if (montadoRef.current) {
          setProgresso((prev) => ({
            ...prev,
            etapa: "ERRO",
            mensagem: err.message || "Erro ao retomar acompanhamento do curso.",
            concluido: true,
            erro: true,
          }));
        }
      } finally {
        if (montadoRef.current) {
          setProcessandoIA(false);
        }
      }
    };

    retomarJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelado = false;

    const carregarCursoOuRascunhos = async () => {
      if (cursoIdUrl) {
        try {
          const resp = await fetch(`${URL_BACKEND}/cursos/${encodeURIComponent(cursoIdUrl)}`);
          if (resp.ok && !cancelado && montadoRef.current) {
            const curso = await resp.json();
            const usuarioAtual = lerUsuarioLogado();
            if (!usuarioPodeAcessarCurso(usuarioAtual, curso)) {
              navigate("/gestao", { replace: true });
              return;
            }
            preencherCamposComCursoDaIA(curso);
            const totalMod = curso?.recursos?.length || 1;
            setProgresso({
              percentual: 100,
              etapa: "CONCLUIDO",
              mensagem: `Curso "${curso.titulo}" carregado com ${pluralizar(totalMod, "módulo", "módulos")} para revisão e publicação.`,
              totalModulos: totalMod,
              modulosProcessados: totalMod,
              tituloCurso: curso.titulo,
              concluido: true,
              erro: false,
            });
            setPasso2Visitado(true);
            setPassoAtual(passoUrl >= 1 && passoUrl <= 3 ? passoUrl : 2);
          }
        } catch {
          // ignora erro ao abrir curso por query param
        }
        return;
      }

      try {
        const salvoUsr = localStorage.getItem("usuarioLogado");
        const usr = salvoUsr ? JSON.parse(salvoUsr) : null;
        const empId = usr?.empresa?.id;
        const urlLista = empId ? `${URL_BACKEND}/cursos/empresa/${empId}` : `${URL_BACKEND}/cursos`;
        const respLista = await fetch(urlLista);
        if (respLista.ok && !cancelado && montadoRef.current) {
          const todos = await respLista.json();
          const inativos = (Array.isArray(todos) ? todos : []).filter((c) => c?.ativo === false);
          setRascunhosPendentes(inativos);
        }
      } catch {
        // ignora erro de listagem de rascunhos
      }
    };

    carregarCursoOuRascunhos();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursoIdUrl, passoUrl]);

  const alternarSetor = (dept) => {
    setVisibilidade((atual) =>
      atual.includes(dept) ? atual.filter((d) => d !== dept) : [...atual, dept]
    );
  };

  const processarArquivoEnviado = async (arquivo) => {
    if (!arquivo || processandoIA) return;

    const nomeLower = arquivo.name.toLowerCase();
    const ehVideo =
      nomeLower.endsWith(".mp4") ||
      nomeLower.endsWith(".mkv") ||
      nomeLower.endsWith(".webm") ||
      nomeLower.endsWith(".mov");

    const modulosPrevistos = ehVideo ? null : 1;

    setArquivoSelecionado({
      name: arquivo.name,
      size: arquivo.size,
      ehVideo,
    });

    const jobId = gerarJobId();
    const emUploadRef = { current: true };
    const inicioJobMs = Date.now();
    setAgoraMs(inicioJobMs);

    setProcessandoIA(true);

    const duracaoVideoLocal = ehVideo ? await obterDuracaoVideoLocal(arquivo) : null;

    setProgresso({
      percentual: 2,
      etapa: "ENVIANDO",
      mensagem: `Iniciando envio de "${arquivo.name}" (${formatarMB(arquivo.size)} MB)...`,
      totalModulos: modulosPrevistos,
      modulosProcessados: 0,
      tituloCurso: titulo.trim() || null,
      tipoFonte: ehVideo ? "VIDEO_UPLOAD" : "ARQUIVO_DOC",
      duracaoVideoSegundos: duracaoVideoLocal,
      iniciadoEmMs: inicioJobMs,
      ultimoSyncServidorMs: null,
      duracaoFinalSegundos: null,
      concluido: false,
      erro: false,
    });

    const pollingPromise = aguardarConclusaoJob({
      jobId,
      tipoFonte: ehVideo ? "VIDEO_UPLOAD" : "ARQUIVO_DOC",
      inicioJobMs,
      duracaoVideoSegundos: duracaoVideoLocal,
      emUploadRef,
    });
    pollingPromise.catch(() => {});

    try {
      const usuarioLogado = JSON.parse(localStorage.getItem("usuarioLogado") || "{}");
      const headers = {
        "x-nome-arquivo": encodeURIComponent(arquivo.name),
        "x-job-id": jobId,
        "x-async": "true",
      };
      if (usuarioLogado.id) {
        headers["x-autor-id"] = String(usuarioLogado.id);
      }
      if (titulo.trim()) {
        headers["x-titulo-curso"] = encodeURIComponent(titulo.trim());
      }
      if (descricao.trim()) {
        headers["x-descricao-curso"] = encodeURIComponent(descricao.trim());
      }
      if (ehVideo && duracaoVideoLocal && duracaoVideoLocal > 0) {
        headers["x-video-duracao"] = String(duracaoVideoLocal);
      }

      const respostaUpload = await enviarArquivoComProgresso({
        url: `${URL_BACKEND}/upload`,
        arquivo,
        headers,
        onProgressoUpload: (carregado, total) => {
          const pctBytes = total > 0 ? Math.round((carregado / total) * 100) : 100;
          const pctGeral = Math.max(3, Math.min(18, Math.round((pctBytes * 18) / 100)));

          if (pctBytes >= 100) {
            emUploadRef.current = false;
            setProgresso((prev) => ({
              ...prev,
              percentual: Math.max(prev?.percentual || 0, 19),
              etapa: ehVideo ? "ANALISANDO_VIDEO" : "GERANDO_MATERIAIS",
              ultimoSyncServidorMs: prev?.ultimoSyncServidorMs ?? Date.now(),
              mensagem: ehVideo
                ? "Arquivo enviado! IA analisando o vídeo e preparando módulos..."
                : `Arquivo enviado! Extraindo conteúdo de "${arquivo.name}" e gerando materiais...`,
            }));
          } else {
            setProgresso((prev) => ({
              ...prev,
              percentual: pctGeral,
              etapa: "ENVIANDO",
              mensagem: `Enviando "${arquivo.name}" (${pctBytes}% • ${formatarMB(carregado)} / ${formatarMB(total)} MB)...`,
            }));
          }
        },
      });

      emUploadRef.current = false;

      let curso = null;
      if (respostaUpload && respostaUpload.id) {
        pararPolling();
        sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
        curso = respostaUpload;
      } else {
        const resultadoPoll = await pollingPromise;
        curso = resultadoPoll?.curso;
      }

      if (!curso) {
        throw new Error("O processamento terminou sem retornar os dados do curso.");
      }

      aplicarCursoConcluido(curso, {
        tipoFonte: ehVideo ? "VIDEO_UPLOAD" : "ARQUIVO_DOC",
        duracaoVideoSegundos: duracaoVideoLocal,
        inicioJobMs,
      });
    } catch (err) {
      emUploadRef.current = false;
      pararPolling();
      sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
      console.error(err);
      setProgresso((prev) => ({
        ...prev,
        etapa: "ERRO",
        mensagem: err.message || "Não foi possível processar o arquivo enviado no momento.",
        concluido: true,
        erro: true,
      }));
    } finally {
      pararPolling();
      setProcessandoIA(false);
    }
  };

  const handleUploadArquivo = (e) => {
    const arquivo = e.target.files?.[0];
    if (arquivo) {
      processarArquivoEnviado(arquivo);
    }
  };

  const handleSoltarArquivo = (e) => {
    e.preventDefault();
    setArrastando(false);
    if (processandoIA) return;
    const arquivo = e.dataTransfer?.files?.[0];
    if (arquivo) {
      processarArquivoEnviado(arquivo);
    }
  };

  const handleGerarPorLink = async () => {
    if (!youtubeUrl.trim() || processandoIA) return;

    const jobId = gerarJobId();
    const inicioJobMs = Date.now();
    setAgoraMs(inicioJobMs);

    setProcessandoIA(true);
    setProgresso({
      percentual: 8,
      etapa: "BAIXANDO",
      mensagem: "Conectando ao YouTube e baixando vídeo para análise...",
      totalModulos: null,
      modulosProcessados: 0,
      tituloCurso: null,
      tipoFonte: "YOUTUBE",
      duracaoVideoSegundos: null,
      iniciadoEmMs: inicioJobMs,
      estimativaPosUploadSegundos: 300,
      uploadRestanteSegundos: 0,
      estimativaServidorSegundos: 300,
      ultimoSyncServidorMs: inicioJobMs,
      duracaoFinalSegundos: null,
      concluido: false,
      erro: false,
    });

    const pollingPromise = aguardarConclusaoJob({
      jobId,
      tipoFonte: "YOUTUBE",
      inicioJobMs,
      duracaoVideoSegundos: null,
    });
    pollingPromise.catch(() => {});

    try {
      const usuarioLogado = JSON.parse(localStorage.getItem("usuarioLogado") || "{}");
      const autorId = usuarioLogado.id || 22;

      const resp = await fetch(
        `${URL_BACKEND}/cursos/publicar-por-video?jobId=${encodeURIComponent(jobId)}&async=true`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            youtubeUrl: youtubeUrl.trim(),
            autorId,
            visibilidade: null,
            numClips: null,
          }),
        }
      );

      if (!resp.ok) {
        const errJson = await resp.json().catch(() => ({}));
        throw new Error(errJson?.erro || errJson?.message || `Erro ${resp.status}`);
      }

      const dados = await resp.json();
      let curso = null;
      let estadoFinal = null;
      if (dados && dados.id) {
        pararPolling();
        sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
        curso = dados;
      } else {
        const resultadoPoll = await pollingPromise;
        curso = resultadoPoll?.curso;
        estadoFinal = resultadoPoll?.estado;
      }

      if (!curso) {
        throw new Error("O processamento terminou sem retornar os dados do curso.");
      }

      aplicarCursoConcluido(curso, {
        tipoFonte: "YOUTUBE",
        duracaoVideoSegundos: estadoFinal?.duracaoVideoSegundos ?? null,
        inicioJobMs,
      });
    } catch (err) {
      pararPolling();
      sessionStorage.removeItem(CHAVE_JOB_CRIACAO_ATIVO);
      console.error(err);
      setProgresso((prev) => ({
        ...prev,
        etapa: "ERRO",
        mensagem:
          err.message ||
          "Não foi possível processar o link informado. Verifique a URL e tente novamente.",
        concluido: true,
        erro: true,
      }));
    } finally {
      pararPolling();
      setProcessandoIA(false);
    }
  };

  const aplicarFormatacaoDescricao = (prefixo, sufixo = "") => {
    const el = textareaRef.current;
    if (!el) return;
    const inicio = el.selectionStart || 0;
    const fim = el.selectionEnd || 0;
    const selecionado = descricao.slice(inicio, fim) || "texto";
    const proximo =
      descricao.slice(0, inicio) + prefixo + selecionado + sufixo + descricao.slice(fim);
    setDescricao(proximo);
    requestAnimationFrame(() => {
      el.focus();
    });
  };

  const salvarRascunhoCurso = async (publicarAgora = false) => {
    const usuarioLogado = JSON.parse(localStorage.getItem("usuarioLogado") || "{}");
    let idCursoFinal = cursoGeradoId;
    const ativoEfetivo = Boolean(publicarAgora || cursoJaAtivo);
    const tentativasValidadas = Math.max(1, Number(tentativasQuiz) || 3);
    const prazoValidado =
      prazoDiasAcesso === "" || prazoDiasAcesso === null
        ? 90
        : Math.max(0, Number(prazoDiasAcesso) || 0);

    if (cursoGeradoId) {
      await fetch(`${URL_BACKEND}/cursos/${cursoGeradoId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: titulo.trim() || "Novo Curso",
          subDescricao: subDescricao.trim(),
          descricao: descricao.trim(),
          imagemCapa: imagemCapa || null,
          cargaHoraria: Number(cargaHoraria) || 1,
          visibilidade,
          emitirCertificado,
          criterioConclusao: exigirNotaQuiz ? "AVALIACOES" : "TODAS_AULAS",
          notaMinimaAprovacao: Number(notaMinimaAprovacao) || 70,
          tentativasQuiz: tentativasValidadas,
          prazoDiasAcesso: prazoValidado,
          ativo: ativoEfetivo,
        }),
      });
    } else if (titulo.trim()) {
      const resp = await fetch(`${URL_BACKEND}/cursos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: titulo.trim(),
          subDescricao: subDescricao.trim(),
          descricao: descricao.trim() || "Curso corporativo estruturado na plataforma REMIXE.",
          imagemCapa: imagemCapa || null,
          cargaHoraria: Number(cargaHoraria) || 1,
          visibilidade,
          emitirCertificado,
          criterioConclusao: exigirNotaQuiz ? "AVALIACOES" : "TODAS_AULAS",
          notaMinimaAprovacao: Number(notaMinimaAprovacao) || 70,
          tentativasQuiz: tentativasValidadas,
          prazoDiasAcesso: prazoValidado,
          empresaId: usuarioLogado?.empresa?.id ?? null,
          autorId: usuarioLogado?.id || 22,
          ativo: ativoEfetivo,
        }),
      });
      if (resp.ok) {
        const criado = await resp.json();
        idCursoFinal = criado.id;
        setCursoGeradoId(criado.id);
        localStorage.setItem("ultimoCursoCriadoId", String(criado.id));
      }
    }

    localStorage.setItem(
      "rascunhoCurso",
      JSON.stringify({ id: idCursoFinal, titulo, subDescricao, descricao })
    );
    return idCursoFinal;
  };

  const aulaAtiva = aulasGeradas[aulaSelecionadaIdx] || null;

  const atualizarCampoAulaAtiva = (campo, valor) => {
    setStatusModuloMsg("");
    setAulasGeradas((atual) =>
      atual.map((item, idx) => (idx === aulaSelecionadaIdx ? { ...item, [campo]: valor } : item))
    );
  };

  const atualizarCampoQuizAulaAtiva = (campo, valor) => {
    setStatusModuloMsg("");
    setAulasGeradas((atual) =>
      atual.map((item, idx) => {
        if (idx !== aulaSelecionadaIdx) return item;
        const quizAtual = item.quiz || {
          enunciado: "",
          alternativaA: "",
          alternativaB: "",
          alternativaC: "",
          alternativaD: "",
          respostaCorreta: 0,
        };
        return {
          ...item,
          quiz: {
            ...quizAtual,
            [campo]: campo === "respostaCorreta" ? Number(valor) : valor,
          },
        };
      })
    );
  };

  const salvarAulaNoServidor = async (aulaAlvo = aulaAtiva, silencioso = false) => {
    if (!cursoGeradoId || !aulaAlvo?.id) return;
    if (!silencioso) setSalvandoAula(true);
    try {
      const temQuiz = Boolean(aulaAlvo.quiz?.enunciado && aulaAlvo.quiz.enunciado.trim());
      const payload = {
        titulo: (aulaAlvo.titulo || `Aula ${aulaSelecionadaIdx + 1}`).trim(),
        nomeModulo: (aulaAlvo.nomeModulo || "Aulas do Curso").trim(),
        tipo: aulaAlvo.tipo || "TEXTO",
        urlArquivo: aulaAlvo.urlArquivo || null,
        conteudoTexto:
          aulaAlvo.conteudoTexto ||
          aulaAlvo.resumoAula ||
          "Conteúdo didático da aula.",
        resumoAula: aulaAlvo.resumoAula ?? "",
        topicosSlides: aulaAlvo.topicosSlides ?? "",
        transcricaoCompleta: aulaAlvo.transcricaoCompleta ?? "",
        quiz: temQuiz
          ? {
              enunciado: aulaAlvo.quiz.enunciado.trim(),
              alternativaA: aulaAlvo.quiz.alternativaA || "",
              alternativaB: aulaAlvo.quiz.alternativaB || "",
              alternativaC: aulaAlvo.quiz.alternativaC || "",
              alternativaD: aulaAlvo.quiz.alternativaD || "",
              respostaCorreta: Number(aulaAlvo.quiz.respostaCorreta ?? 0),
            }
          : null,
        ordem: aulaAlvo.ordem || aulaSelecionadaIdx + 1,
      };

      const resp = await fetch(
        `${URL_BACKEND}/cursos/${cursoGeradoId}/recursos/${aulaAlvo.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (resp.ok) {
        const atualizado = await resp.json();
        setAulasGeradas((atual) =>
          atual.map((item) => (item.id === atualizado.id ? { ...item, ...atualizado } : item))
        );
        if (!silencioso) {
          setStatusModuloMsg("✓ Alterações desta aula salvas com sucesso!");
        }
      } else if (!silencioso) {
        setStatusModuloMsg("❌ Não foi possível salvar as alterações da aula.");
      }
    } catch (e) {
      console.error("Erro ao salvar módulo:", e);
      if (!silencioso) {
        setStatusModuloMsg("❌ Erro de conexão ao salvar a aula.");
      }
    } finally {
      if (!silencioso) setSalvandoAula(false);
    }
  };

  const reordenarModulo = async (idxOrigem, direcao) => {
    const idxDestino = idxOrigem + direcao;
    if (idxDestino < 0 || idxDestino >= aulasGeradas.length) return;

    const copia = [...aulasGeradas];
    const [movido] = copia.splice(idxOrigem, 1);
    copia.splice(idxDestino, 0, movido);
    const renumerados = copia.map((item, idx) => ({ ...item, ordem: idx + 1 }));

    setAulasGeradas(renumerados);
    setAulaSelecionadaIdx(idxDestino);

    if (cursoGeradoId) {
      await Promise.all([
        salvarAulaNoServidor(renumerados[idxOrigem], true),
        salvarAulaNoServidor(renumerados[idxDestino], true),
      ]);
      setStatusModuloMsg("✓ Ordem dos módulos atualizada!");
    }
  };

  const excluirModulo = async (idxAlvo) => {
    const alvo = aulasGeradas[idxAlvo];
    if (!alvo) return;
    if (aulasGeradas.length <= 1) {
      setStatusModuloMsg("O curso precisa manter pelo menos 1 módulo/aula.");
      return;
    }

    try {
      if (cursoGeradoId && alvo.id) {
        const resp = await fetch(
          `${URL_BACKEND}/cursos/${cursoGeradoId}/recursos/${alvo.id}`,
          { method: "DELETE" }
        );
        if (!resp.ok) {
          setStatusModuloMsg("❌ Não foi possível remover o módulo no servidor.");
          return;
        }
      }
      const filtrados = aulasGeradas
        .filter((_, idx) => idx !== idxAlvo)
        .map((item, idx) => ({ ...item, ordem: idx + 1 }));
      setAulasGeradas(filtrados);
      setAulaSelecionadaIdx((atual) => Math.max(0, Math.min(atual, filtrados.length - 1)));
      setStatusModuloMsg("✓ Módulo removido do curso.");
    } catch (e) {
      console.error("Erro ao excluir módulo:", e);
      setStatusModuloMsg("❌ Erro ao remover o módulo.");
    }
  };

  const adicionarModuloManual = async () => {
    if (!novoModuloTitulo.trim()) return;
    setSalvandoAula(true);
    setStatusModuloMsg("");
    try {
      let idCurso = cursoGeradoId;
      if (!idCurso) {
        idCurso = await salvarRascunhoCurso(false);
      }
      const novaOrdem = aulasGeradas.length + 1;
      const payload = {
        titulo: novoModuloTitulo.trim(),
        nomeModulo: novoModuloSecao.trim() || "Aulas do Curso",
        tipo: "TEXTO",
        urlArquivo: null,
        conteudoTexto:
          novoModuloTexto.trim() || "Conteúdo didático adicionado manualmente pelo instrutor.",
        quiz: null,
        ordem: novaOrdem,
      };

      if (idCurso) {
        const resp = await fetch(`${URL_BACKEND}/cursos/${idCurso}/recursos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (resp.ok) {
          const criado = await resp.json();
          const novaLista = [...aulasGeradas, criado];
          setAulasGeradas(novaLista);
          setAulaSelecionadaIdx(novaLista.length - 1);
        }
      } else {
        const novaLista = [...aulasGeradas, { ...payload, id: Date.now() }];
        setAulasGeradas(novaLista);
        setAulaSelecionadaIdx(novaLista.length - 1);
      }

      setNovoModuloTitulo("");
      setNovoModuloTexto("");
      setMostrarNovoModulo(false);
      setStatusModuloMsg("✓ Novo módulo adicionado ao curso!");
    } catch (e) {
      console.error("Erro ao adicionar módulo:", e);
      setStatusModuloMsg("❌ Não foi possível adicionar o módulo.");
    } finally {
      setSalvandoAula(false);
    }
  };

  const avancarParaPasso2 = async () => {
    if (processandoIA || salvandoManual) return;
    setSalvandoManual(true);
    try {
      await salvarRascunhoCurso(false);
      setPasso2Visitado(true);
      setPassoAtual(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error("Erro ao avançar para o Passo 2:", e);
      setPasso2Visitado(true);
      setPassoAtual(2);
    } finally {
      setSalvandoManual(false);
    }
  };

  const avancarParaPasso3 = async () => {
    if (processandoIA || salvandoManual || salvandoAula) return;
    setSalvandoManual(true);
    try {
      const aulasParaSalvar = aulasGeradas.filter((a) => a?.id);
      if (aulasParaSalvar.length > 0) {
        await Promise.all(aulasParaSalvar.map((a) => salvarAulaNoServidor(a, true)));
      }
      await salvarRascunhoCurso(false);
      setPasso2Visitado(true);
      setPassoAtual(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error("Erro ao avançar para o Passo 3:", e);
      setPassoAtual(3);
    } finally {
      setSalvandoManual(false);
    }
  };

  const publicarCursoFinal = async () => {
    setSalvandoManual(true);
    try {
      await salvarRascunhoCurso(true);
      navigate("/creator");
    } catch (e) {
      console.error("Erro ao publicar curso:", e);
      navigate("/creator");
    } finally {
      setSalvandoManual(false);
    }
  };

  const capturarFrameAtualComoCapa = async () => {
    if (!cursoGeradoId || !aulaAtiva) return;
    setCarregandoCapa(true);
    setStatusCapaMsg("");
    try {
      const segundoAtual = videoPlayerRef.current?.currentTime || 5;
      const resp = await fetch(
        `${URL_BACKEND}/cursos/${cursoGeradoId}/capturar-capa-frame?segundo=${encodeURIComponent(
          segundoAtual.toFixed(2)
        )}&recursoId=${encodeURIComponent(aulaAtiva.id || "")}`,
        { method: "POST" }
      );
      if (!resp.ok) {
        throw new Error("Não foi possível capturar o frame atual.");
      }
      const dados = await resp.json();
      if (dados?.imagemCapa) {
        setImagemCapa(dados.imagemCapa);
        setOpcoesCapa((prev) => [
          {
            id: `captura_${Date.now()}`,
            rotulo: `Frame capturado (${Math.round(segundoAtual)}s)`,
            url: dados.imagemCapa,
          },
          ...prev,
        ]);
        setStatusCapaMsg("✓ Frame atual definido como capa do curso!");
        setStatusModuloMsg("✓ Frame atual do vídeo definido como capa do curso!");
      }
    } catch (e) {
      console.error("Erro ao capturar frame:", e);
      setStatusCapaMsg("❌ Falha ao capturar frame do vídeo.");
    } finally {
      setCarregandoCapa(false);
    }
  };

  const gerarCapaTematicaDoCurso = async () => {
    setCarregandoCapa(true);
    setStatusCapaMsg("");
    try {
      let idCurso = cursoGeradoId;
      if (!idCurso) {
        idCurso = await salvarRascunhoCurso(false);
      } else {
        await salvarRascunhoCurso(false);
      }
      if (!idCurso) return;

      const resp = await fetch(`${URL_BACKEND}/cursos/${idCurso}/gerar-capa-editorial`, {
        method: "POST",
      });
      if (!resp.ok) {
        throw new Error("Não foi possível gerar a capa temática.");
      }
      const dados = await resp.json();
      if (dados?.imagemCapa) {
        setImagemCapa(dados.imagemCapa);
        setOpcoesCapa((prev) => [
          {
            id: `editorial_${Date.now()}`,
            rotulo: "Capa Temática do Curso (Gerada)",
            url: dados.imagemCapa,
          },
          ...prev.filter((p) => p.id !== "editorial"),
        ]);
        setStatusCapaMsg("✓ Capa temática gerada com o título e módulos do curso!");
      }
    } catch (e) {
      console.error("Erro ao gerar capa temática:", e);
      setStatusCapaMsg("❌ Falha ao gerar a capa temática do curso.");
    } finally {
      setCarregandoCapa(false);
    }
  };

  const handleUploadCapaPersonalizada = async (e) => {
    const arq = e.target.files?.[0];
    if (!arq) return;
    setCarregandoCapa(true);
    setStatusCapaMsg("");
    try {
      let idCurso = cursoGeradoId;
      if (!idCurso) {
        idCurso = await salvarRascunhoCurso(false);
      }
      if (!idCurso) return;
      const resp = await fetch(`${URL_BACKEND}/cursos/${idCurso}/upload-capa`, {
        method: "POST",
        headers: {
          "x-nome-arquivo": encodeURIComponent(arq.name),
        },
        body: arq,
      });
      if (!resp.ok) {
        throw new Error("Falha ao enviar imagem de capa.");
      }
      const dados = await resp.json();
      if (dados?.imagemCapa) {
        setImagemCapa(dados.imagemCapa);
        setOpcoesCapa((prev) => [
          {
            id: `upload_${Date.now()}`,
            rotulo: `Imagem enviada (${arq.name})`,
            url: dados.imagemCapa,
          },
          ...prev,
        ]);
        setStatusCapaMsg("✓ Nova capa enviada e aplicada ao curso!");
      }
    } catch (err) {
      console.error("Erro no upload de capa:", err);
      setStatusCapaMsg("❌ Não foi possível enviar a imagem de capa.");
    } finally {
      setCarregandoCapa(false);
    }
  };

  const estagioAtual = progresso
    ? resolverEstagioAtual(progresso.etapa, progresso.percentual, progresso.erro)
    : 0;

  const textoBadgeModulos = (() => {
    if (!progresso) return "";
    if (progresso.totalModulos != null) {
      const done = progresso.modulosProcessados || 0;
      const sufixoDone =
        !progresso.concluido && done > 0 ? ` (${done}/${progresso.totalModulos} prontos)` : "";
      return `${progresso.totalModulos} ${
        progresso.totalModulos === 1 ? "módulo" : "módulos"
      } no curso${sufixoDone}`;
    }
    return "IA definindo módulos...";
  })();

  const decorridoMs = progresso?.iniciadoEmMs
    ? Math.max(0, agoraMs - progresso.iniciadoEmMs)
    : 0;

  const decorridoSegundos = Math.round(decorridoMs / 1000);

  const indiceEstagioAtivo = Math.min(4, Math.max(1, estagioAtual || 1));
  const estagioAtivoObj =
    ESTAGIOS_SIMPLES.find((e) => e.id === indiceEstagioAtivo) || ESTAGIOS_SIMPLES[0];
  const indiceAcaoAtiva =
    Math.floor(decorridoMs / 2500) % estagioAtivoObj.acoes.length;
  const acaoAtivaBase =
    estagioAtivoObj.acoes[indiceAcaoAtiva] || estagioAtivoObj.acoes[0];
  const moduloEmExecucao =
    progresso?.totalModulos > 0
      ? Math.min(
          progresso.totalModulos,
          Math.max(1, (progresso.modulosProcessados || 0) + 1)
        )
      : null;

  const acaoAtualTexto =
    moduloEmExecucao && indiceEstagioAtivo === 3
      ? `Aula ${moduloEmExecucao} de ${progresso.totalModulos}: ${acaoAtivaBase}`
      : acaoAtivaBase;

  const metricasAproveitamento = calcularAproveitamentoVideoETranscricoes(
    aulasGeradas,
    progresso?.duracaoVideoSegundos
  );

  const renderBarraAproveitamentoSimples = () => {
    if (!metricasAproveitamento) return null;
    const m = metricasAproveitamento;
    return (
      <div className={Styles.etaLiveBar} style={{ marginBottom: "6px" }}>
        <div className={Styles.etaLivePrimary}>
          <span className={Styles.etaLiveBadge}>
            {m.taxaAproveitamentoTranscricaoGeralPct}% do vídeo aproveitado
          </span>
          <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--rx-text-soft)" }}>
            {m.temRecorteTemporal
              ? `${formatarDuracaoLegivel(m.somaDuracaoModulosSeg)} de conteúdo útil dividido em ${m.totalModulos} ${
                  m.totalModulos === 1 ? "módulo" : "módulos"
                }`
              : `Conteúdo da fala dividido em ${m.totalModulos} ${
                  m.totalModulos === 1 ? "módulo" : "módulos"
                }`}
          </span>
        </div>
      </div>
    );
  };

  const podeAvancarPasso1 =
    !processandoIA && Boolean(cursoGeradoId || aulasGeradas.length > 0 || titulo.trim());

  const urlArquivoMidia = (caminho) => resolverUrlMidia(caminho);

  return (
    <div className={Styles.fundao}>
      <Header />
      <div className={Styles.fundo}>
        <div className={Styles.conteudo}>
          <div className={Styles.titulo_curso}>
            <p>Cursos</p>
            <img className={Styles.seta} src={Seta} alt="" />
            <p className={Styles.texto_preto}>Novo Curso com IA</p>
          </div>

          {passoAtual === 1 && !processandoIA && !cursoGeradoId && rascunhosPendentes.length > 0 && (
            <div
              style={{
                width: "85%",
                margin: "0 0 18px 0",
                padding: "14px 18px",
                borderRadius: "12px",
                backgroundColor: "var(--rx-accent-soft)",
                border: "1px solid var(--rx-accent-border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ fontSize: "0.88rem", color: "var(--rx-accent-text)", fontWeight: "600" }}>
                Você possui <strong>{rascunhosPendentes.length}</strong>{" "}
                {flexionar(rascunhosPendentes.length, "curso processado", "cursos processados")} aguardando revisão e publicação:
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {rascunhosPendentes.slice(0, 3).map((rasc) => (
                  <button
                    key={rasc.id}
                    type="button"
                    onClick={() => {
                      preencherCamposComCursoDaIA(rasc);
                      const totalMod = rasc?.recursos?.length || 1;
                      setProgresso({
                        percentual: 100,
                        etapa: "CONCLUIDO",
                        mensagem: `Rascunho "${rasc.titulo}" retomado com ${pluralizar(totalMod, "módulo", "módulos")}.`,
                        totalModulos: totalMod,
                        modulosProcessados: totalMod,
                        tituloCurso: rasc.titulo,
                        concluido: true,
                        erro: false,
                      });
                      setPasso2Visitado(true);
                      setPassoAtual(2);
                    }}
                    style={{
                      padding: "7px 14px",
                      borderRadius: "999px",
                      border: "1px solid var(--rx-primary-hover)",
                      backgroundColor: "var(--rx-primary)",
                      color: "#FFFFFF",
                      fontSize: "0.8rem",
                      fontWeight: "700",
                      cursor: "pointer",
                    }}
                  >
                    Retomar: {rasc.titulo.length > 36 ? `${rasc.titulo.slice(0, 36)}...` : rasc.titulo} →
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={Styles.etapas} aria-label="Etapas de criação de curso">
            <div className={Styles.etapas_ajuste}>
              <button
                type="button"
                className={Styles.etapaStepBtn}
                onClick={() => !processandoIA && setPassoAtual(1)}
                disabled={processandoIA}
              >
                <div className={Styles.circulo_verde}>{passoAtual > 1 ? "✓" : "1"}</div>
                <p className={Styles.texto_preto}>1. Upload &amp; IA</p>
              </button>

              <div className={passoAtual >= 2 ? Styles.linha1 : Styles.linha2} />

              <button
                type="button"
                className={Styles.etapaStepBtn}
                onClick={() => {
                  if (podeAvancarPasso1) avancarParaPasso2();
                }}
                disabled={!podeAvancarPasso1}
              >
                <div
                  className={
                    passoAtual >= 2 || passo2Visitado ? Styles.circulo_verde : Styles.circulo
                  }
                >
                  {passoAtual > 2 ? "✓" : "2"}
                </div>
                <p className={passoAtual >= 2 || passo2Visitado ? Styles.texto_preto : undefined}>
                  2. Módulos &amp; Conteúdo
                </p>
              </button>

              <div className={passoAtual === 3 ? Styles.linha1 : Styles.linha2} />

              <button
                type="button"
                className={Styles.etapaStepBtn}
                onClick={() => {
                  if (passo2Visitado && podeAvancarPasso1) avancarParaPasso3();
                }}
                disabled={!passo2Visitado || !podeAvancarPasso1}
                title={
                  !passo2Visitado
                    ? "Passe obrigatoriamente pelo Passo 2 (Módulos & Conteúdo) antes de publicar"
                    : ""
                }
              >
                <div className={passoAtual === 3 ? Styles.circulo_verde : Styles.circulo}>3</div>
                <p className={passoAtual === 3 ? Styles.texto_preto : undefined}>
                  3. Configurações &amp; Publicar
                </p>
              </button>
            </div>
          </div>

          {/* HERO DINÂMICA CONFORME A ETAPA ATUAL (1, 2 ou 3) */}
          <section className={Styles.iaHeroCard}>
            {passoAtual === 1 && (
              <>
                <div className={Styles.iaHeroHeader}>
                  <div>
                    <span className={Styles.iaBadge}>Passo 1 de 3 • Upload &amp; Processamento IA</span>
                    <h1 className={Styles.iaHeroTitle}>
                      Envie seu arquivo ou link e acompanhe a estruturação do curso
                    </h1>
                    <p className={Styles.iaHeroSubtitle}>
                      Suba um vídeo (.mp4), documento (.pdf / .pptx) ou cole um link do YouTube. O curso fica salvo apenas como <strong>rascunho</strong> enquanto a IA gera os módulos — ele só será publicado no Passo 3 após a sua aprovação.
                    </p>
                  </div>
                  {cursoGeradoId && (
                    <span className={Styles.draftStatusPill}>
                      Rascunho salvo • Aguardando revisão
                    </span>
                  )}
                </div>

                <div className={Styles.ingestGrid}>
                  <label
                    className={`${Styles.dropzone} ${arrastando ? Styles.dropzoneActive : ""} ${
                      processandoIA ? Styles.dropzoneDisabled : ""
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!processandoIA) setArrastando(true);
                    }}
                    onDragLeave={() => setArrastando(false)}
                    onDrop={handleSoltarArquivo}
                  >
                    <span className={Styles.dropzoneIcon} aria-hidden="true">
                      📁
                    </span>
                    <p className={Styles.dropzoneTitle}>
                      {arquivoSelecionado
                        ? `${arquivoSelecionado.name} (${formatarMB(arquivoSelecionado.size)} MB)`
                        : "Clique para subir arquivo ou arraste e solte aqui"}
                    </p>
                    <p className={Styles.dropzoneFormats}>
                      Vídeos (.mp4, .mov, .mkv, .webm) • Apresentações (.pptx) • Documentos (.pdf) • Imagens
                    </p>
                    <input
                      type="file"
                      accept="video/mp4,video/*,.pdf,.pptx,.ppt,image/*"
                      onChange={handleUploadArquivo}
                      disabled={processandoIA}
                      hidden
                    />
                  </label>

                  <div className={Styles.youtubeBox}>
                    <div>
                      <p className={Styles.youtubeTitle}>Ou extraia diretamente de um link do YouTube</p>
                      <p className={Styles.configHint} style={{ marginTop: "4px" }}>
                        A IA baixa, transcreve, corta as aulas e gera slides, resumos e áudios.
                      </p>
                    </div>

                    <div className={Styles.youtubeInputRow}>
                      <input
                        type="text"
                        className={Styles.youtubeInput}
                        value={youtubeUrl}
                        onChange={(e) => setYoutubeUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                        disabled={processandoIA}
                      />
                      <button
                        type="button"
                        className={Styles.youtubeBtn}
                        onClick={handleGerarPorLink}
                        disabled={processandoIA || !youtubeUrl.trim()}
                      >
                        {processandoIA ? "Processando geração..." : "Extrair Aulas e Gerar Curso"}
                      </button>
                    </div>
                  </div>
                </div>

                {progresso && (
                  <div
                    className={`${Styles.progressPanel} ${
                      progresso.concluido && !progresso.erro
                        ? Styles.progressPanelDone
                        : progresso.erro
                        ? Styles.progressPanelError
                        : ""
                    }`}
                    aria-live="polite"
                  >
                    <div className={Styles.progressTopRow}>
                      <div className={Styles.progressStatusBlock}>
                        {!progresso.concluido && !progresso.erro && (
                          <span className={Styles.spinnerDot} aria-hidden="true" />
                        )}
                        <div>
                          <p className={Styles.progressMessage}>
                            {progresso.erro ? "Erro: " : progresso.concluido ? "✓ " : ""}
                            {progresso.mensagem}
                          </p>
                          {progresso.tituloCurso && (
                            <p className={Styles.progressSubInfo}>
                              Curso identificado: <strong>{progresso.tituloCurso}</strong>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className={Styles.progressRightMeta}>
                        <span className={Styles.modulosBadge}>{textoBadgeModulos}</span>
                        <span className={Styles.percentText}>{progresso.percentual}%</span>
                      </div>
                    </div>

                    <div
                      className={Styles.progressTrack}
                      role="progressbar"
                      aria-valuenow={progresso.percentual}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`${Styles.progressFill} ${
                          progresso.erro ? Styles.progressFillError : ""
                        }`}
                        style={{ width: `${Math.max(4, progresso.percentual)}%` }}
                      />
                    </div>

                    {!progresso.erro && (
                      <div
                        className={`${Styles.etaLiveBar} ${
                          progresso.concluido ? Styles.etaLiveDone : ""
                        }`}
                      >
                        {progresso.concluido ? (
                          <>
                            <div className={Styles.etaLivePrimary}>
                              <span className={Styles.etaLiveBadge}>
                                ✓ Concluído em{" "}
                                {formatarDuracaoLegivel(
                                  progresso.duracaoFinalSegundos ?? decorridoSegundos
                                )}
                              </span>
                              <span>
                                Curso pronto! Avance ao Passo 2 para revisar as aulas.
                              </span>
                            </div>
                            <div className={Styles.etaLiveMetaGroup}>
                              {metricasAproveitamento && (
                                <span>
                                  Aproveitamento do vídeo:{" "}
                                  <strong>
                                    {metricasAproveitamento.taxaAproveitamentoTranscricaoGeralPct}%
                                  </strong>
                                </span>
                              )}
                              {progresso.duracaoVideoSegundos > 0 && (
                                <span>
                                  Duração do vídeo:{" "}
                                  <strong>{formatarDuracaoLegivel(progresso.duracaoVideoSegundos)}</strong>
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className={Styles.etaLivePrimary}>
                              <span className={Styles.etaLiveBadge}>Fazendo agora</span>
                              <span>{acaoAtualTexto}</span>
                            </div>
                            <div className={Styles.etaLiveMetaGroup}>
                              <span>
                                Decorrido: <strong>{formatarCronometro(decorridoSegundos)}</strong>
                              </span>
                              {progresso.duracaoVideoSegundos > 0 && (
                                <span>
                                  Vídeo:{" "}
                                  <strong>{formatarDuracaoLegivel(progresso.duracaoVideoSegundos)}</strong>
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div className={Styles.stagesGrid}>
                      {ESTAGIOS_SIMPLES.map((st) => {
                        const concluidoEstagio = !progresso.erro && estagioAtual > st.id;
                        const ativoEstagio = !progresso.erro && estagioAtual === st.id;
                        return (
                          <div
                            key={st.id}
                            className={`${Styles.stageItem} ${
                              concluidoEstagio
                                ? Styles.stageDone
                                : ativoEstagio
                                ? Styles.stageActive
                                : ""
                            }`}
                          >
                            <span>{concluidoEstagio ? "✓" : ativoEstagio ? "●" : "○"}</span>
                            <span>{st.rotulo}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {passoAtual === 2 && (
              <div className={Styles.iaHeroHeader}>
                <div>
                  <span className={Styles.iaBadge}>Passo 2 de 3 • Módulos &amp; Conteúdo</span>
                  <h1 className={Styles.iaHeroTitle}>
                    Visualize e personalize os módulos e conteúdos do curso
                  </h1>
                  <p className={Styles.iaHeroSubtitle}>
                    Revise cada módulo gerado para <strong>{titulo || "seu curso"}</strong>. Clique em qualquer aula à esquerda para assistir ao corte, abrir os PDFs/áudio, editar títulos, resumos, tópicos de slides, perguntas do quiz ou reordenar antes de avançar para a publicação.
                  </p>
                </div>
                <div className={Styles.heroStepMetaRight}>
                  <span className={Styles.draftStatusPill}>
                    {aulasGeradas.length} {aulasGeradas.length === 1 ? "módulo" : "módulos"} no rascunho
                  </span>
                  <button
                    type="button"
                    className={Styles.addModuloHeroBtn}
                    onClick={() => setMostrarNovoModulo((v) => !v)}
                  >
                    {mostrarNovoModulo ? "✕ Cancelar nova aula" : "+ Adicionar Aula Manual"}
                  </button>
                </div>
              </div>
            )}

            {passoAtual === 3 && (
              <div className={Styles.iaHeroHeader}>
                <div>
                  <span className={Styles.iaBadge}>
                    Passo 3 de 3 • Configurações Avançadas &amp; Publicação
                  </span>
                  <h1 className={Styles.iaHeroTitle}>
                    Configure visibilidade, certificado, nota mínima e publique o curso
                  </h1>
                  <p className={Styles.iaHeroSubtitle}>
                    Última etapa! O curso <strong>{titulo || "Novo Curso"}</strong> e seus{" "}
                    <strong>{pluralizar(aulasGeradas.length, "módulo", "módulos")}</strong> estão salvos como rascunho e aguardam seu aval final para entrar no catálogo da empresa.
                  </p>
                </div>
                <span className={Styles.draftStatusPill}>
                  Aguardando sua aprovação para publicar
                </span>
              </div>
            )}
          </section>

          {/* CONTEÚDO DO PASSO 1: DADOS GERAIS + LISTA DE MÓDULOS COM MESMA ALTURA */}
          {passoAtual === 1 && (
            <div className={Styles.dados_curso}>
              <div className={Styles.dados_caixa1}>
                <div className={Styles.ajuste_caixa1}>
                  <p className={Styles.texto_preto}>
                    Nome do Curso *{" "}
                    {cursoGeradoId && (
                      <span style={{ color: "var(--rx-accent-text)", fontSize: "12px" }}>
                        (Preenchido pela IA ✓)
                      </span>
                    )}
                  </p>
                  <input
                    className={Styles.input_subdescricao}
                    type="text"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Será preenchido automaticamente após o processamento ou digite manualmente..."
                  />

                  <p className={Styles.texto_preto}>Sub-descrição | Resumo curto</p>
                  <input
                    className={Styles.input_subdescricao}
                    type="text"
                    value={subDescricao}
                    onChange={(e) => setSubDescricao(e.target.value)}
                    placeholder="Gancho principal extraído automaticamente pela IA..."
                  />

                  <div className={Styles.metaInputsRow}>
                    <div>
                      <p className={Styles.texto_preto}>Carga horária (h)</p>
                      <input
                        className={Styles.input_subdescricao}
                        type="number"
                        min="1"
                        max="500"
                        value={cargaHoraria}
                        onChange={(e) => setCargaHoraria(e.target.value)}
                      />
                    </div>
                    <div>
                      <p className={Styles.texto_preto}>Total de módulos gerados</p>
                      <input
                        className={Styles.input_subdescricao}
                        type="text"
                        readOnly
                        value={
                          aulasGeradas.length > 0
                            ? pluralizar(aulasGeradas.length, "módulo / aula pronto", "módulos / aulas prontos")
                            : "Definido automaticamente pela IA"
                        }
                      />
                    </div>
                  </div>

                  <p className={Styles.texto_preto}>Descrição Completa do Curso *</p>
                  <div className={Styles.editor}>
                    <div className={Styles.barra_ferramentas}>
                      <button
                        type="button"
                        title="Negrito"
                        onClick={() => aplicarFormatacaoDescricao("**", "**")}
                      >
                        <b>B</b>
                      </button>
                      <button
                        type="button"
                        title="Itálico"
                        onClick={() => aplicarFormatacaoDescricao("_", "_")}
                      >
                        <i>I</i>
                      </button>
                      <span className={Styles.divisor} />
                      <button
                        type="button"
                        title="Adicionar tópico"
                        onClick={() => aplicarFormatacaoDescricao("\n• ")}
                      >
                        • Lista
                      </button>
                      <button
                        type="button"
                        title="Adicionar seção"
                        onClick={() => aplicarFormatacaoDescricao("\n\nMódulo: ")}
                      >
                        + Seção
                      </button>
                    </div>

                    <textarea
                      ref={textareaRef}
                      value={descricao}
                      onChange={(e) => setDescricao(e.target.value)}
                      placeholder="A IA vai listar aqui automaticamente os tópicos, módulos e objetivos pedagógicos extraídos do conteúdo..."
                    />
                  </div>
                </div>
              </div>

              <div className={Styles.dados_caixa2}>
                <div className={Styles.titulo_caixa2}>
                  <div className={Styles.verde_caixa2} />
                  <p className={Styles.texto_preto}>
                    {aulasGeradas.length > 0
                      ? `Módulos / Aulas Gerados (${aulasGeradas.length})`
                      : "Prévia dos Módulos / Aulas"}
                  </p>
                </div>

                {renderBarraAproveitamentoSimples()}

                {aulasGeradas.length > 0 ? (
                  <div className={Styles.modulosList}>
                    {aulasGeradas.map((aula, idx) => {
                      const modMetrica = metricasAproveitamento?.modulos?.[idx];
                      return (
                        <div key={aula.id || idx} className={Styles.moduloCard}>
                          <div className={Styles.moduloTitle}>
                            Módulo {aula.ordem || idx + 1}: {aula.titulo}
                          </div>
                          {modMetrica && (
                            <div className={Styles.utilizationModuloStatsRow}>
                              <span>
                                {modMetrica.intervaloTempoTexto
                                  ? `Minuto ${modMetrica.intervaloTempoTexto} (${formatarDuracaoLegivel(
                                      modMetrica.duracaoModuloSeg
                                    )})`
                                  : `${modMetrica.participacaoTranscricaoCursoPct}% do conteúdo do curso`}
                              </span>
                              <span className={Styles.utilizationModuloPillStrong}>
                                {modMetrica.taxaAproveitamentoTranscricaoPct}% aproveitado •{" "}
                                {modMetrica.participacaoTranscricaoCursoPct}% do curso
                              </span>
                            </div>
                          )}
                          <div className={Styles.moduloAssets}>
                            <span className={Styles.assetTag}>{aula.tipo || "AULA"}</span>
                            {aula.urlSlides && <span className={Styles.assetTag}>Slides PDF</span>}
                            {aula.urlPdfResumo && <span className={Styles.assetTag}>Resumo PDF</span>}
                            {aula.urlPdfTranscricao && (
                              <span className={Styles.assetTag}>Documentação PDF</span>
                            )}
                            {aula.urlAudioResumo && <span className={Styles.assetTag}>Áudio MP3</span>}
                            {aula.quiz && <span className={Styles.assetTag}>Quiz</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={Styles.foto}>
                    <div className={Styles.upload_conteudo}>
                      <div className={Styles.upload_icone}>🎬</div>
                      <p className={Styles.upload_titulo}>Aguardando arquivo ou link</p>
                      <p className={Styles.upload_descricao}>
                        Assim que você subir o arquivo ou colar o link do YouTube acima, a IA definirá os módulos e exibirá aqui cada aula gerada automaticamente:
                      </p>
                      <div className={Styles.aiDeliverablesGrid}>
                        <div className={Styles.aiDeliverablePill}>Vídeo Desktop &amp; Mobile</div>
                        <div className={Styles.aiDeliverablePill}>Apresentação em PDF</div>
                        <div className={Styles.aiDeliverablePill}>Resumo &amp; Áudio MP3</div>
                        <div className={Styles.aiDeliverablePill}>Quiz &amp; Documentação</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CONTEÚDO DO PASSO 2: VISUALIZAÇÃO E PERSONALIZAÇÃO DOS MÓDULOS E CONTEÚDOS */}
          {passoAtual === 2 && (
            <div className={Styles.step2Workspace}>
              {mostrarNovoModulo && (
                <div className={Styles.novoModuloBox}>
                  <h3 className={Styles.novoModuloTitle}>Adicionar nova aula ou módulo complementar</h3>
                  <div className={Styles.novoModuloGrid}>
                    <div>
                      <label className={Styles.fieldSmallLabel}>Título da Aula *</label>
                      <input
                        type="text"
                        className={Styles.input_subdescricao}
                        value={novoModuloTitulo}
                        onChange={(e) => setNovoModuloTitulo(e.target.value)}
                        placeholder="Ex.: Boas práticas e conclusão do módulo"
                      />
                    </div>
                    <div>
                      <label className={Styles.fieldSmallLabel}>Seção / Agrupamento</label>
                      <input
                        type="text"
                        className={Styles.input_subdescricao}
                        value={novoModuloSecao}
                        onChange={(e) => setNovoModuloSecao(e.target.value)}
                        placeholder="Aulas do Curso"
                      />
                    </div>
                  </div>
                  <div>
                    <label className={Styles.fieldSmallLabel}>Conteúdo didático / Resumo da aula</label>
                    <textarea
                      className={Styles.step2Textarea}
                      rows={3}
                      value={novoModuloTexto}
                      onChange={(e) => setNovoModuloTexto(e.target.value)}
                      placeholder="Escreva o conteúdo, explicação ou orientações desta aula..."
                    />
                  </div>
                  <div className={Styles.novoModuloActions}>
                    <button
                      type="button"
                      className={Styles.botao_voltar}
                      onClick={() => setMostrarNovoModulo(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className={Styles.botao_publicar}
                      disabled={salvandoAula || !novoModuloTitulo.trim()}
                      onClick={adicionarModuloManual}
                    >
                      {salvandoAula ? "Adicionando..." : "+ Confirmar Nova Aula"}
                    </button>
                  </div>
                </div>
              )}

              <div className={Styles.step2Columns}>
                {/* Coluna esquerda: lista selecionável de módulos */}
                <div className={Styles.step2Sidebar}>
                  <div className={Styles.titulo_caixa2}>
                    <div className={Styles.verde_caixa2} />
                    <p className={Styles.texto_preto}>
                      Módulos do Curso ({aulasGeradas.length})
                    </p>
                  </div>

                  {renderBarraAproveitamentoSimples()}

                  {aulasGeradas.length === 0 ? (
                    <div className={Styles.emptyStep2Sidebar}>
                      <p>Nenhum módulo cadastrado ainda.</p>
                      <button
                        type="button"
                        className={Styles.addModuloHeroBtn}
                        onClick={() => setMostrarNovoModulo(true)}
                      >
                        + Criar Primeiro Módulo
                      </button>
                    </div>
                  ) : (
                    <div className={Styles.step2ModulosScroll}>
                      {aulasGeradas.map((aula, idx) => {
                        const selecionado = idx === aulaSelecionadaIdx;
                        const modMetrica = metricasAproveitamento?.modulos?.[idx];
                        return (
                          <div
                            key={aula.id || idx}
                            role="button"
                            tabIndex={0}
                            aria-pressed={selecionado}
                            onClick={() => {
                              setAulaSelecionadaIdx(idx);
                              setStatusModuloMsg("");
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setAulaSelecionadaIdx(idx);
                                setStatusModuloMsg("");
                              }
                            }}
                            className={`${Styles.step2ModuloItem} ${
                              selecionado ? Styles.step2ModuloItemActive : ""
                            }`}
                          >
                            <div className={Styles.step2ModuloItemTop}>
                              <span className={Styles.step2ModuloIndex}>
                                Módulo {aula.ordem || idx + 1}
                              </span>
                              <div
                                className={Styles.step2OrderBtns}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  title="Mover para cima"
                                  disabled={idx === 0}
                                  onClick={() => reordenarModulo(idx, -1)}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  title="Mover para baixo"
                                  disabled={idx === aulasGeradas.length - 1}
                                  onClick={() => reordenarModulo(idx, 1)}
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  title="Remover este módulo"
                                  disabled={aulasGeradas.length <= 1}
                                  onClick={() => excluirModulo(idx)}
                                >
                                  ✕
                                </button>
                              </div>
                            </div>
                            <p className={Styles.step2ModuloItemTitle}>{aula.titulo}</p>
                            {modMetrica && (
                              <div className={Styles.utilizationModuloStatsRow}>
                                <span>
                                  {modMetrica.intervaloTempoTexto
                                    ? `Minuto ${modMetrica.intervaloTempoTexto}`
                                    : `${modMetrica.participacaoTranscricaoCursoPct}% do curso`}
                                </span>
                                <span className={Styles.utilizationModuloPillStrong}>
                                  {modMetrica.taxaAproveitamentoTranscricaoPct}% aproveitado
                                </span>
                              </div>
                            )}
                            <div className={Styles.moduloAssets}>
                              <span className={Styles.assetTag}>{aula.tipo || "AULA"}</span>
                              {aula.urlSlides && <span className={Styles.assetTag}>Slides</span>}
                              {aula.urlPdfResumo && <span className={Styles.assetTag}>Resumo</span>}
                              {aula.urlPdfTranscricao && <span className={Styles.assetTag}>Doc</span>}
                              {aula.urlAudioResumo && <span className={Styles.assetTag}>Áudio</span>}
                              {aula.quiz?.enunciado && <span className={Styles.assetTag}>Quiz</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Coluna direita: editor e visualizador detalhado da aula selecionada */}
                <div className={Styles.step2EditorPane}>
                  {aulaAtiva ? (
                    <>
                      <div className={Styles.step2EditorHeader}>
                        <div>
                          <span className={Styles.iaBadge}>
                            Editando Módulo {aulaAtiva.ordem || aulaSelecionadaIdx + 1} de{" "}
                            {aulasGeradas.length}
                          </span>
                          <h2 className={Styles.step2EditorTitle}>{aulaAtiva.titulo}</h2>
                        </div>
                        <div className={Styles.step2HeaderActions}>
                          {statusModuloMsg && (
                            <span className={Styles.step2StatusFeedback}>{statusModuloMsg}</span>
                          )}
                          {cursoGeradoId && aulaAtiva.id && (
                            <button
                              type="button"
                              className={Styles.botao_avancar}
                              disabled={salvandoAula}
                              onClick={() => salvarAulaNoServidor(aulaAtiva, false)}
                            >
                              {salvandoAula ? "Salvando..." : "Salvar Alterações da Aula"}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className={Styles.step2BasicFieldsGrid}>
                        <div>
                          <label className={Styles.fieldSmallLabel}>Título do Módulo / Aula *</label>
                          <input
                            type="text"
                            className={Styles.input_subdescricao}
                            value={aulaAtiva.titulo || ""}
                            onChange={(e) => atualizarCampoAulaAtiva("titulo", e.target.value)}
                          />
                        </div>
                        <div>
                          <label className={Styles.fieldSmallLabel}>Seção / Trilha do Módulo</label>
                          <input
                            type="text"
                            className={Styles.input_subdescricao}
                            value={aulaAtiva.nomeModulo || "Aulas do Curso"}
                            onChange={(e) => atualizarCampoAulaAtiva("nomeModulo", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className={Styles.step2TabsBar}>
                        <button
                          type="button"
                          className={`${Styles.step2TabBtn} ${
                            abaModuloAtiva === "conteudo" ? Styles.step2TabBtnActive : ""
                          }`}
                          onClick={() => setAbaModuloAtiva("conteudo")}
                        >
                          Textos, Resumo &amp; Transcrição
                        </button>
                        <button
                          type="button"
                          className={`${Styles.step2TabBtn} ${
                            abaModuloAtiva === "midia" ? Styles.step2TabBtnActive : ""
                          }`}
                          onClick={() => setAbaModuloAtiva("midia")}
                        >
                          Vídeo, PDFs &amp; Áudio Gerados
                        </button>
                        <button
                          type="button"
                          className={`${Styles.step2TabBtn} ${
                            abaModuloAtiva === "quiz" ? Styles.step2TabBtnActive : ""
                          }`}
                          onClick={() => setAbaModuloAtiva("quiz")}
                        >
                          Quiz de Fixação
                        </button>
                      </div>

                      {abaModuloAtiva === "conteudo" && (
                        <div className={Styles.step2TabContent}>
                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Resumo Didático da Aula (exibido aos alunos na aba Resumo)
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={5}
                              value={aulaAtiva.resumoAula || ""}
                              onChange={(e) => atualizarCampoAulaAtiva("resumoAula", e.target.value)}
                              placeholder="Resumo estruturado da aula..."
                            />
                          </div>

                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Contexto / Gancho Pedagógico da Aula
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={3}
                              value={aulaAtiva.conteudoTexto || ""}
                              onChange={(e) =>
                                atualizarCampoAulaAtiva("conteudoTexto", e.target.value)
                              }
                              placeholder="Gancho principal e objetivo da aula..."
                            />
                          </div>

                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Roteiro / Tópicos dos Slides
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={5}
                              value={aulaAtiva.topicosSlides || ""}
                              onChange={(e) =>
                                atualizarCampoAulaAtiva("topicosSlides", e.target.value)
                              }
                              placeholder="Tópicos abordados nos slides desta aula..."
                            />
                          </div>

                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Transcrição Extraída deste Módulo{" "}
                              {metricasAproveitamento?.modulos?.[aulaSelecionadaIdx] && (
                                <span style={{ color: "var(--rx-green-text-strong)", fontWeight: 800 }}>
                                  ({metricasAproveitamento.modulos[aulaSelecionadaIdx].palavrasTranscricao} palavras •{" "}
                                  {metricasAproveitamento.modulos[aulaSelecionadaIdx].taxaAproveitamentoTranscricaoPct}% de fala útil aproveitada)
                                </span>
                              )}
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={5}
                              value={aulaAtiva.transcricaoCompleta || ""}
                              onChange={(e) =>
                                atualizarCampoAulaAtiva("transcricaoCompleta", e.target.value)
                              }
                              placeholder="Transcrição do trecho de vídeo correspondente a este módulo..."
                            />
                          </div>
                        </div>
                      )}

                      {abaModuloAtiva === "midia" && (
                        <div className={Styles.step2TabContent}>
                          {aulaAtiva.urlArquivo &&
                            (aulaAtiva.tipo === "SHORTS" ||
                              aulaAtiva.tipo === "VIDEO" ||
                              /\.(mp4|webm|mov|mkv)$/i.test(aulaAtiva.urlArquivo)) && (
                              <div className={Styles.mediaPreviewBox}>
                                <div className={Styles.mediaPreviewHeaderRow}>
                                  <label className={Styles.fieldSmallLabel} style={{ marginBottom: 0 }}>
                                    🎥 Prévia do Corte de Vídeo desta Aula
                                  </label>
                                  {cursoGeradoId && (
                                    <button
                                      type="button"
                                      className={Styles.captureFrameBtn}
                                      disabled={carregandoCapa}
                                      onClick={capturarFrameAtualComoCapa}
                                    >
                                      {carregandoCapa
                                        ? "Capturando..."
                                        : "📸 Usar frame atual do vídeo como Capa do Curso"}
                                    </button>
                                  )}
                                </div>
                                <video
                                  ref={videoPlayerRef}
                                  key={aulaAtiva.urlArquivo}
                                  controls
                                  className={Styles.step2VideoPlayer}
                                  src={urlArquivoMidia(aulaAtiva.urlArquivo)}
                                />
                              </div>
                            )}

                          {aulaAtiva.urlAudioResumo && (
                            <div className={Styles.mediaPreviewBox}>
                              <label className={Styles.fieldSmallLabel}>
                                🎧 Resumo Narrado em Áudio (MP3)
                              </label>
                              <audio
                                key={aulaAtiva.urlAudioResumo}
                                controls
                                className={Styles.step2AudioPlayer}
                                src={urlArquivoMidia(aulaAtiva.urlAudioResumo)}
                              />
                            </div>
                          )}

                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              📂 Materiais em PDF Gerados pela IA para esta Aula
                            </label>
                            <div className={Styles.pdfLinksRow}>
                              {aulaAtiva.urlSlides ? (
                                <a
                                  href={urlArquivoMidia(aulaAtiva.urlSlides)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={Styles.pdfLinkBtn}
                                >
                                  📑 Abrir Slides (PDF) ↗
                                </a>
                              ) : (
                                <span className={Styles.pdfLinkMuted}>Slides não disponíveis</span>
                              )}

                              {aulaAtiva.urlPdfResumo ? (
                                <a
                                  href={urlArquivoMidia(aulaAtiva.urlPdfResumo)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={Styles.pdfLinkBtn}
                                >
                                  📝 Abrir Resumo (PDF) ↗
                                </a>
                              ) : (
                                <span className={Styles.pdfLinkMuted}>Resumo PDF não disponível</span>
                              )}

                              {aulaAtiva.urlPdfTranscricao ? (
                                <a
                                  href={urlArquivoMidia(aulaAtiva.urlPdfTranscricao)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={Styles.pdfLinkBtn}
                                >
                                  📄 Abrir Documentação Técnica (PDF) ↗
                                </a>
                              ) : (
                                <span className={Styles.pdfLinkMuted}>
                                  Documentação PDF não disponível
                                </span>
                              )}
                            </div>
                          </div>

                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Transcrição Completa da Aula (editável)
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={5}
                              value={aulaAtiva.transcricaoCompleta || ""}
                              onChange={(e) =>
                                atualizarCampoAulaAtiva("transcricaoCompleta", e.target.value)
                              }
                              placeholder="Transcrição do áudio/vídeo desta aula..."
                            />
                          </div>
                        </div>
                      )}

                      {abaModuloAtiva === "quiz" && (
                        <div className={Styles.step2TabContent}>
                          <div>
                            <label className={Styles.fieldSmallLabel}>
                              Enunciado da Questão do Módulo
                            </label>
                            <textarea
                              className={Styles.step2Textarea}
                              rows={3}
                              value={aulaAtiva.quiz?.enunciado || ""}
                              onChange={(e) =>
                                atualizarCampoQuizAulaAtiva("enunciado", e.target.value)
                              }
                              placeholder="Digite a pergunta de avaliação referente a este módulo..."
                            />
                          </div>

                          <div className={Styles.quizOptionsGrid}>
                            {[
                              { letra: "A", campo: "alternativaA", idx: 0 },
                              { letra: "B", campo: "alternativaB", idx: 1 },
                              { letra: "C", campo: "alternativaC", idx: 2 },
                              { letra: "D", campo: "alternativaD", idx: 3 },
                            ].map((opt) => {
                              const correta =
                                Number(aulaAtiva.quiz?.respostaCorreta ?? 0) === opt.idx;
                              return (
                                <div
                                  key={opt.campo}
                                  className={`${Styles.quizOptionCard} ${
                                    correta ? Styles.quizOptionCardCorrect : ""
                                  }`}
                                >
                                  <div className={Styles.quizOptionHeader}>
                                    <span className={Styles.quizOptionLetter}>
                                      Alternativa {opt.letra}
                                    </span>
                                    <label className={Styles.quizCorrectRadio}>
                                      <input
                                        type="radio"
                                        name={`correta-aula-${aulaSelecionadaIdx}`}
                                        checked={correta}
                                        onChange={() =>
                                          atualizarCampoQuizAulaAtiva("respostaCorreta", opt.idx)
                                        }
                                      />
                                      <span>{correta ? "✓ Resposta Correta" : "Marcar correta"}</span>
                                    </label>
                                  </div>
                                  <input
                                    type="text"
                                    className={Styles.input_subdescricao}
                                    value={aulaAtiva.quiz?.[opt.campo] || ""}
                                    onChange={(e) =>
                                      atualizarCampoQuizAulaAtiva(opt.campo, e.target.value)
                                    }
                                    placeholder={`Texto da alternativa ${opt.letra}...`}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className={Styles.emptyStep2Sidebar}>
                      <p>Selecione um módulo à esquerda ou adicione uma nova aula para editar.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CONTEÚDO DO PASSO 3: CONFIGURAÇÕES AVANÇADAS E PUBLICAÇÃO COM AVAL DO ADMIN */}
          {passoAtual === 3 && (
            <section
              className={Styles.step3Card}
              aria-label="Configurações avançadas e publicação do curso"
            >
              <div className={Styles.step3SummaryBanner}>
                <div className={Styles.step3SummaryItem}>
                  <span className={Styles.step3SummaryLabel}>Curso</span>
                  <strong className={Styles.step3SummaryValue}>{titulo || "Novo Curso"}</strong>
                </div>
                <div className={Styles.step3SummaryItem}>
                  <span className={Styles.step3SummaryLabel}>Módulos Revisados</span>
                  <strong className={Styles.step3SummaryValue}>
                    {aulasGeradas.length} {aulasGeradas.length === 1 ? "aula" : "aulas"}
                  </strong>
                </div>
                <div className={Styles.step3SummaryItem}>
                  <span className={Styles.step3SummaryLabel}>Carga Horária</span>
                  <strong className={Styles.step3SummaryValue}>{cargaHoraria || 1}h</strong>
                </div>
                <div className={Styles.step3SummaryItem}>
                  <span className={Styles.step3SummaryLabel}>Status no Catálogo</span>
                  <strong className={Styles.step3SummaryDraftBadge}>
                    {cursoJaAtivo ? "✓ Publicado no Catálogo" : "🔒 Rascunho (Não publicado)"}
                  </strong>
                </div>
              </div>

              <div className={Styles.advancedHeader}>
                <div className={Styles.advancedTitleRow}>
                  <div className={Styles.advancedAccent} />
                  <h2 className={Styles.advancedTitle}>Capa do Curso (Extraída do Vídeo)</h2>
                </div>
                <p className={Styles.advancedSubtitle}>
                  Escolha um frame real extraído diretamente do vídeo, a thumbnail original ou envie uma imagem própria.
                </p>
              </div>

              <div className={Styles.coverSelectorPanel}>
                <div className={Styles.coverCurrentPreviewWrap}>
                  {imagemCapa ? (
                    <img
                      src={resolverUrlMidia(imagemCapa)}
                      alt="Capa atual do curso"
                      className={Styles.coverCurrentImg}
                    />
                  ) : (
                    <div className={Styles.coverEmptyBox}>
                      <span>🎬 Capa extraída automaticamente ao processar o vídeo</span>
                    </div>
                  )}
                  <span className={Styles.coverCurrentBadge}>Capa Selecionada</span>
                </div>

                <div className={Styles.coverOptionsColumn}>
                  <div className={Styles.coverOptionsTopRow}>
                    <span className={Styles.configLabel}>
                      Opções de capa do curso ({opcoesCapa.length})
                    </span>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className={Styles.captureFrameBtn}
                        disabled={carregandoCapa}
                        onClick={gerarCapaTematicaDoCurso}
                      >
                        {carregandoCapa ? "Gerando..." : "✨ Gerar Capa Temática do Curso"}
                      </button>
                      <label className={Styles.uploadCustomCoverBtn}>
                        <span>📁 Subir Capa Própria (.jpg/.png)</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadCapaPersonalizada}
                          disabled={carregandoCapa}
                          hidden
                        />
                      </label>
                    </div>
                  </div>

                  {statusCapaMsg && <p className={Styles.step2StatusFeedback}>{statusCapaMsg}</p>}

                  {opcoesCapa.length > 0 ? (
                    <div className={Styles.coverThumbsGrid}>
                      {opcoesCapa.map((op) => {
                        const ativa = imagemCapa === op.url;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => {
                              setImagemCapa(op.url);
                              setStatusCapaMsg(`✓ "${op.rotulo}" selecionada como capa!`);
                            }}
                            className={`${Styles.coverThumbCard} ${
                              ativa ? Styles.coverThumbCardActive : ""
                            }`}
                          >
                            <img src={resolverUrlMidia(op.url)} alt={op.rotulo} className={Styles.coverThumbImg} />
                            <span className={Styles.coverThumbLabel}>
                              {ativa ? "✓ " : ""}
                              {op.rotulo}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className={Styles.configHint}>
                      Você também pode pausar o vídeo em qualquer módulo no Passo 2 e clicar em &ldquo;📸 Usar frame atual do vídeo como Capa&rdquo;, ou enviar uma imagem acima.
                    </p>
                  )}
                </div>
              </div>

              <div className={Styles.advancedHeader}>
                <div className={Styles.advancedTitleRow}>
                  <div className={Styles.advancedAccent} />
                  <h2 className={Styles.advancedTitle}>Configurações Avançadas do Curso</h2>
                </div>
                <p className={Styles.advancedSubtitle}>
                  Escolha quem pode acessar o curso, se haverá emissão de certificado e a nota mínima exigida nos quizzes.
                </p>
              </div>

              <div className={Styles.configStrip}>
                <div className={Styles.configGroup}>
                  <span className={Styles.configLabel}>Visibilidade por setor</span>
                  <div className={Styles.configChips}>
                    <button
                      type="button"
                      disabled={processandoIA || salvandoManual}
                      className={`${Styles.configChip} ${
                        visibilidade.length === 0 ? Styles.configChipActive : ""
                      }`}
                      onClick={() => setVisibilidade([])}
                    >
                      {visibilidade.length === 0 ? "✓ " : ""}Todos
                    </button>

                    {DEPARTAMENTOS.map((dept) => {
                      const marcado = visibilidade.includes(dept);
                      return (
                        <button
                          key={dept}
                          type="button"
                          disabled={processandoIA || salvandoManual}
                          className={`${Styles.configChip} ${
                            marcado ? Styles.configChipActive : ""
                          }`}
                          onClick={() => alternarSetor(dept)}
                        >
                          {marcado ? "✓ " : ""}
                          {ROTULOS_DEPARTAMENTO[dept] || dept}
                        </button>
                      );
                    })}
                  </div>

                  <p className={Styles.configHint}>
                    {visibilidade.length === 0
                      ? "Todos os colaboradores da empresa poderão visualizar após a publicação."
                      : `Restrito aos setores selecionados (${visibilidade.length}).`}
                  </p>
                </div>

                <div className={Styles.configGroup}>
                  <span className={Styles.configLabel}>
                    Certificado &amp; Critério de Conclusão
                  </span>
                  <div className={Styles.configChips}>
                    <button
                      type="button"
                      disabled={processandoIA || salvandoManual}
                      className={`${Styles.configChip} ${
                        emitirCertificado ? Styles.configChipActive : ""
                      }`}
                      onClick={() => setEmitirCertificado((v) => !v)}
                    >
                      {emitirCertificado ? "✓ " : ""}🎓 Emitir certificado
                    </button>

                    <button
                      type="button"
                      disabled={processandoIA || salvandoManual}
                      className={`${Styles.configChip} ${
                        exigirNotaQuiz ? Styles.configChipActive : ""
                      }`}
                      onClick={() => setExigirNotaQuiz((v) => !v)}
                    >
                      {exigirNotaQuiz ? "✓ " : ""}📊 Exigir nota
                    </button>

                    <label
                      className={`${Styles.inlineNumberWrap} ${
                        exigirNotaQuiz
                          ? Styles.inlineNumberWrapActive
                          : Styles.inlineNumberWrapMuted
                      }`}
                    >
                      <span>Mín.</span>
                      <input
                        type="number"
                        min="10"
                        max="100"
                        disabled={processandoIA || salvandoManual || !exigirNotaQuiz}
                        className={Styles.inlineNumberInput}
                        value={notaMinimaAprovacao}
                        onChange={(e) => setNotaMinimaAprovacao(e.target.value)}
                      />
                      <span>%</span>
                    </label>

                    <label className={`${Styles.inlineNumberWrap} ${Styles.inlineNumberWrapActive}`}>
                      <span>Tentativas Quiz</span>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        disabled={processandoIA || salvandoManual}
                        className={Styles.inlineNumberInput}
                        value={tentativasQuiz}
                        onChange={(e) => setTentativasQuiz(e.target.value)}
                      />
                    </label>

                    <label className={`${Styles.inlineNumberWrap} ${Styles.inlineNumberWrapActive}`}>
                      <span>Prazo</span>
                      <input
                        type="number"
                        min="0"
                        max="3650"
                        disabled={processandoIA || salvandoManual}
                        className={Styles.inlineNumberInput}
                        value={prazoDiasAcesso}
                        onChange={(e) => setPrazoDiasAcesso(e.target.value)}
                      />
                      <span>dias</span>
                    </label>
                  </div>
                  <p className={Styles.configHint}>
                    {emitirCertificado ? "Com certificado digital" : "Sem certificado"} •{" "}
                    {exigirNotaQuiz
                      ? `Nota mínima ${notaMinimaAprovacao || 70}% nos quizzes`
                      : "Conclui ao finalizar todas as aulas"}{" "}
                    • {pluralizar(tentativasQuiz || 3, "tentativa", "tentativas")} antes de revisão •{" "}
                    {Number(prazoDiasAcesso) > 0
                      ? `${pluralizar(prazoDiasAcesso, "dia", "dias")} de validade por matrícula`
                      : "Acesso sem prazo de expiração"}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* RODAPÉ DE NAVEGAÇÃO OBRIGATÓRIA ENTRE OS 3 PASSOS */}
          <div className={Styles.finalizacao}>
            <div className={Styles.ajuste}>
              {passoAtual === 1 && (
                <>
                  <Link to="/creator" className={Styles.botao_voltar}>
                    ← Voltar ao Painel
                  </Link>

                  <div className={Styles.finalActionsRight}>
                    <button
                      type="button"
                      disabled={!podeAvancarPasso1 || salvandoManual}
                      onClick={avancarParaPasso2}
                      className={Styles.botao_publicar}
                    >
                      {salvandoManual
                        ? "Salvando rascunho..."
                        : "Avançar para Módulos & Conteúdo (Passo 2) ➔"}
                    </button>
                  </div>
                </>
              )}

              {passoAtual === 2 && (
                <>
                  <button
                    type="button"
                    className={Styles.botao_voltar}
                    onClick={() => setPassoAtual(1)}
                  >
                    ← Voltar ao Passo 1 (Upload &amp; Dados)
                  </button>

                  <div className={Styles.finalActionsRight}>
                    <button
                      type="button"
                      disabled={salvandoManual || salvandoAula || aulasGeradas.length === 0}
                      onClick={avancarParaPasso3}
                      className={Styles.botao_publicar}
                    >
                      {salvandoManual
                        ? "Salvando..."
                        : "Avançar para Configurações & Publicar (Passo 3) ➔"}
                    </button>
                  </div>
                </>
              )}

              {passoAtual === 3 && (
                <>
                  <button
                    type="button"
                    className={Styles.botao_voltar}
                    onClick={() => setPassoAtual(2)}
                  >
                    ← Voltar ao Passo 2 (Módulos &amp; Conteúdo)
                  </button>

                  <div className={Styles.finalActionsRight}>
                    <button
                      type="button"
                      disabled={processandoIA || salvandoManual}
                      onClick={publicarCursoFinal}
                      className={Styles.botao_publicar}
                    >
                      {salvandoManual
                        ? "Publicando curso..."
                        : "✓ Aprovar e Publicar Curso Agora"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default Informacoes;
