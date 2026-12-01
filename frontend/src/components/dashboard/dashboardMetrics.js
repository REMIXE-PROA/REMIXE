import {
  DEPARTAMENTOS,
  ROTULOS_DEPARTAMENTO,
} from "../../utils/usuarioUtils";

export { DEPARTAMENTOS, ROTULOS_DEPARTAMENTO };

/**
 * Monta o payload completo esperado por AtualizarCursoDTO no backend para evitar
 * sobrescrever campos existentes com null durante edições parciais.
 */
export function montarPayloadAtualizacaoCurso(curso, sobrescritas = {}) {
  return {
    titulo: (sobrescritas.titulo ?? curso?.titulo ?? "").trim(),
    subDescricao: sobrescritas.subDescricao ?? curso?.subDescricao ?? "",
    descricao: sobrescritas.descricao ?? curso?.descricao ?? "",
    imagemCapa: sobrescritas.imagemCapa !== undefined ? sobrescritas.imagemCapa : (curso?.imagemCapa || null),
    cargaHoraria: Math.max(1, Number(sobrescritas.cargaHoraria ?? curso?.cargaHoraria) || 1),
    visibilidade: Array.isArray(sobrescritas.visibilidade)
      ? sobrescritas.visibilidade
      : (Array.isArray(curso?.visibilidade) ? curso.visibilidade : []),
    salvarProgressoAutomaticamente:
      sobrescritas.salvarProgressoAutomaticamente ?? (curso?.salvarProgressoAutomaticamente !== false),
    permitirContinuarOndeParou:
      sobrescritas.permitirContinuarOndeParou ?? (curso?.permitirContinuarOndeParou !== false),
    emitirCertificado:
      sobrescritas.emitirCertificado ?? (curso?.emitirCertificado !== false),
    notaMinimaAprovacao: Math.min(
      100,
      Math.max(0, Number(sobrescritas.notaMinimaAprovacao ?? curso?.notaMinimaAprovacao ?? 70))
    ),
    tentativasQuiz: Math.max(
      1,
      Number(sobrescritas.tentativasQuiz ?? curso?.tentativasQuiz ?? 3)
    ),
    criterioConclusao: sobrescritas.criterioConclusao ?? curso?.criterioConclusao ?? "TODAS_AULAS",
    nomeTurma: sobrescritas.nomeTurma ?? curso?.nomeTurma ?? "Turma Atual",
    dataInicioTurma:
      sobrescritas.dataInicioTurma !== undefined
        ? (sobrescritas.dataInicioTurma || null)
        : (curso?.dataInicioTurma || null),
    dataFimTurma:
      sobrescritas.dataFimTurma !== undefined
        ? (sobrescritas.dataFimTurma || null)
        : (curso?.dataFimTurma || null),
    prazoDiasAcesso:
      sobrescritas.prazoDiasAcesso !== undefined
        ? Math.max(0, Number(sobrescritas.prazoDiasAcesso) || 0)
        : (curso?.prazoDiasAcesso ?? 90),
    atualizarPeriodoTurma: Boolean(sobrescritas.atualizarPeriodoTurma),
    ativo: sobrescritas.ativo ?? (curso?.ativo !== false),
  };
}

/**
 * Avalia quais formatos multimodais gerados por IA estão presentes em um recurso/aula.
 */
export function calcularCoberturaRecurso(recurso) {
  const video = Boolean(recurso?.urlArquivo);
  const slides = Boolean(recurso?.urlSlides);
  const audio = Boolean(recurso?.urlAudioResumo);
  const pdf = Boolean(recurso?.urlPdfResumo || recurso?.urlPdfTranscricao);
  const quiz = Boolean(recurso?.quiz?.enunciado);

  const flags = [video, slides, audio, pdf, quiz];
  const totalDisponiveis = flags.filter(Boolean).length;

  return {
    video,
    slides,
    audio,
    pdf,
    quiz,
    totalDisponiveis,
    percentual: Math.round((totalDisponiveis / 5) * 100),
  };
}

/**
 * Consolida indicadores de conteúdo IA e engajamento de alunos para um curso específico.
 */
export function calcularResumoCurso(curso, matriculasDoCurso = []) {
  const recursos = Array.isArray(curso?.recursos) ? curso.recursos : [];
  const totalAulas = recursos.length;

  const contagens = {
    video: 0,
    slides: 0,
    audio: 0,
    pdf: 0,
    quiz: 0,
  };

  let somaPercentualAulas = 0;
  for (const rec of recursos) {
    const cob = calcularCoberturaRecurso(rec);
    if (cob.video) contagens.video += 1;
    if (cob.slides) contagens.slides += 1;
    if (cob.audio) contagens.audio += 1;
    if (cob.pdf) contagens.pdf += 1;
    if (cob.quiz) contagens.quiz += 1;
    somaPercentualAulas += cob.percentual;
  }

  const coberturaIaPercent =
    totalAulas > 0 ? Math.round(somaPercentualAulas / totalAulas) : 0;

  const totalMatriculas = matriculasDoCurso.length;
  const matriculasConcluidas = matriculasDoCurso.filter(
    (m) => m?.status === "CONCLUIDA"
  ).length;
  const somaProgresso = matriculasDoCurso.reduce(
    (acc, m) => acc + (Number(m?.progresso) || 0),
    0
  );
  const mediaProgresso =
    totalMatriculas > 0 ? Math.round(somaProgresso / totalMatriculas) : 0;

  return {
    totalAulas,
    coberturaIaPercent,
    contagens,
    formatosPresentes: {
      video: contagens.video > 0,
      slides: contagens.slides > 0,
      audio: contagens.audio > 0,
      pdf: contagens.pdf > 0,
      quiz: contagens.quiz > 0,
    },
    totalMatriculas,
    matriculasConcluidas,
    mediaProgresso,
    temMatriculas: totalMatriculas > 0,
  };
}

/**
 * Agrega todas as métricas executivas e por segmento para a dashboard do gestor.
 */
export function calcularMetricasGerais({
  cursos = [],
  usuarios = [],
  matriculas = [],
  empresa = null,
}) {
  const cursosAtivosList = cursos.filter((c) => c?.ativo !== false);
  const totalCursos = cursos.length;
  const cursosAtivos = cursosAtivosList.length;
  const cursosPausados = totalCursos - cursosAtivos;

  const matriculasPorCurso = new Map();
  for (const m of matriculas) {
    const cId = m?.curso?.id;
    if (!cId) continue;
    if (!matriculasPorCurso.has(cId)) {
      matriculasPorCurso.set(cId, []);
    }
    matriculasPorCurso.get(cId).push(m);
  }

  let totalAulas = 0;
  let cargaHorariaTotal = 0;
  let totalVideos = 0;
  let totalSlides = 0;
  let totalAudios = 0;
  let totalPdfs = 0;
  let totalQuizzes = 0;
  let somaCobertura = 0;

  const cursosAnalisados = cursos.map((curso) => {
    const matCurso = matriculasPorCurso.get(curso.id) || [];
    const resumo = calcularResumoCurso(curso, matCurso);
    totalAulas += resumo.totalAulas;
    cargaHorariaTotal += Number(curso?.cargaHoraria) || 1;
    totalVideos += resumo.contagens.video;
    totalSlides += resumo.contagens.slides;
    totalAudios += resumo.contagens.audio;
    totalPdfs += resumo.contagens.pdf;
    totalQuizzes += resumo.contagens.quiz;
    somaCobertura += resumo.coberturaIaPercent;

    return {
      ...curso,
      resumo,
    };
  });

  const coberturaGeralPercent =
    totalCursos > 0 ? Math.round(somaCobertura / totalCursos) : 0;

  const mixRecursos = [
    { id: "video", label: "Vídeos / Shorts", total: totalVideos, color: "#3B82F6" },
    { id: "slides", label: "Apresentações", total: totalSlides, color: "#8B5CF6" },
    { id: "audio", label: "Áudio Resumo", total: totalAudios, color: "#1E3A8A" },
    { id: "pdf", label: "Materiais PDF", total: totalPdfs, color: "#A78BFA" },
    { id: "quiz", label: "Quizzes Fixação", total: totalQuizzes, color: "#5B21B6" },
  ];

  const totalItensMultimodais = mixRecursos.reduce((acc, item) => acc + item.total, 0);

  const totalUsuarios = usuarios.length;
  const usuariosAtivos = usuarios.filter((u) => u?.ativo !== false).length;
  const empresaRef = empresa || usuarios.find((u) => u?.empresa)?.empresa || null;
  const limitePlano = Number(empresaRef?.limiteUsuarios) || 100;
  const nomePlano = empresaRef?.plano || "CORPORATE";
  const ocupacaoPlanoPercent =
    limitePlano > 0 ? Math.min(100, Math.round((totalUsuarios / limitePlano) * 100)) : 0;

  const totalMatriculas = matriculas.length;
  const matriculasConcluidas = matriculas.filter(
    (m) => m?.status === "CONCLUIDA"
  ).length;
  const matriculasEmAndamento = matriculas.filter(
    (m) => m?.status === "EM_ANDAMENTO"
  ).length;
  const somaConclusao = matriculas.reduce(
    (acc, m) => acc + (Number(m?.progresso) || 0),
    0
  );
  const taxaConclusaoMedia =
    totalMatriculas > 0 ? Math.round(somaConclusao / totalMatriculas) : 0;

  const porDepartamento = DEPARTAMENTOS.map((codigo) => {
    const colabsDept = usuarios.filter((u) => u?.departamento === codigo);
    const cursosDirecionados = cursosAtivosList.filter(
      (c) => Array.isArray(c?.visibilidade) && c.visibilidade.includes(codigo)
    ).length;
    const cursosGlobais = cursosAtivosList.filter(
      (c) => !Array.isArray(c?.visibilidade) || c.visibilidade.length === 0
    ).length;
    const matriculasDept = matriculas.filter(
      (m) => m?.aluno?.departamento === codigo
    );
    const mediaDept =
      matriculasDept.length > 0
        ? Math.round(
            matriculasDept.reduce((acc, m) => acc + (Number(m?.progresso) || 0), 0) /
              matriculasDept.length
          )
        : null;

    return {
      codigo,
      nome: ROTULOS_DEPARTAMENTO[codigo] || codigo,
      colaboradores: colabsDept.length,
      cursosDirecionados,
      cursosAcessiveis: cursosDirecionados + cursosGlobais,
      totalMatriculas: matriculasDept.length,
      mediaConclusao: mediaDept,
    };
  });

  return {
    totalCursos,
    cursosAtivos,
    cursosPausados,
    totalAulas,
    cargaHorariaTotal,
    coberturaGeralPercent,
    mixRecursos,
    totalItensMultimodais,
    totalUsuarios,
    usuariosAtivos,
    limitePlano,
    nomePlano,
    ocupacaoPlanoPercent,
    totalMatriculas,
    matriculasConcluidas,
    matriculasEmAndamento,
    taxaConclusaoMedia,
    porDepartamento,
    cursosAnalisados,
  };
}
