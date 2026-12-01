import { pluralizar, flexionar } from "./certificadosApi.js";

function decodificarBase64Url(str) {
  try {
    const b64 = String(str || "")
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    return atob(b64 + pad);
  } catch {
    return null;
  }
}

function validarIntegridadeSessao(usuario) {
  if (!usuario || typeof usuario !== "object" || !usuario.id) {
    return false;
  }
  const token = String(usuario.token || "").trim();
  if (!token) {
    // Compatibilidade caso a sessão tenha sido criada antes da emissão de token
    return true;
  }
  if (!token.includes(".")) {
    return false;
  }
  const [payloadB64, assinaturaB64] = token.split(".");
  if (!payloadB64 || !assinaturaB64 || assinaturaB64.length < 20) {
    return false;
  }
  const payload = decodificarBase64Url(payloadB64);
  if (!payload) return false;

  const partes = payload.split(":");
  if (partes.length < 4) return false;

  const [idToken, empIdToken, nivelToken, expMsToken] = partes;
  const expMs = Number(expMsToken);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return false;
  }
  if (Number(idToken) !== Number(usuario.id)) {
    return false;
  }
  const nivelLocal = String(
    usuario.nivelAcesso || (usuario.admin ? "ADMIN" : "ALUNO")
  ).toUpperCase();
  if (String(nivelToken).toUpperCase() !== nivelLocal) {
    return false;
  }
  const empLocal = Number(usuario?.empresa?.id || usuario?.empresaId || 0);
  const empAssinado = Number(empIdToken || 0);
  if (empAssinado > 0 && empLocal > 0 && empAssinado !== empLocal) {
    return false;
  }
  return true;
}

export function lerUsuarioLogado() {
  try {
    const salvo =
      localStorage.getItem("usuarioLogado") ||
      localStorage.getItem("remixe_usuario");
    const parsed = salvo ? JSON.parse(salvo) : null;
    if (!parsed || typeof parsed !== "object" || !parsed.id) {
      return null;
    }
    if (!validarIntegridadeSessao(parsed)) {
      localStorage.removeItem("usuarioLogado");
      localStorage.removeItem("remixe_usuario");
      sessionStorage.removeItem("remixeModoGestao");
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function usuarioPodeAcessarCurso(usuario, curso) {
  if (!usuario || !curso) return false;
  const empUsuario = Number(usuario?.empresa?.id || usuario?.empresaId || 0);
  const empCurso = Number(curso?.empresa?.id || curso?.empresaId || 0);
  if (empUsuario > 0 && empCurso > 0 && empUsuario !== empCurso) {
    return false;
  }
  const nivel = normalizarNivelAcesso(usuario);
  if (nivel === "ALUNO" && curso.ativo === false) {
    return false;
  }
  return true;
}

export function normalizarNivelAcesso(usuario) {
  if (!usuario) return null;
  const nivel = String(usuario.nivelAcesso || "").toUpperCase();
  if (["ALUNO", "GESTOR", "ADMIN", "SUPER_ADMIN"].includes(nivel)) {
    return nivel;
  }
  if (usuario.admin === true) {
    return "ADMIN";
  }
  return "ALUNO";
}

export function obterRotaInicialPorPerfil(usuario) {
  const nivel = normalizarNivelAcesso(usuario);
  if (nivel === "GESTOR" || nivel === "ADMIN" || nivel === "SUPER_ADMIN") {
    return "/gestao";
  }
  return "/catalogo";
}

export function usuarioPodeAcessarDestino(usuario, destino) {
  if (!usuario || typeof destino !== "string" || !destino.startsWith("/") || destino.startsWith("//")) {
    return false;
  }
  const caminhoBase = destino.split("?")[0].split("#")[0].toLowerCase();
  const nivel = normalizarNivelAcesso(usuario);

  const rotasSomenteSuperAdmin = [
    "/equipe",
    "/gestao-equipe",
    "/cadastrofuncionario",
    "/cadastro-funcionario",
    "/funcionarios",
    "/aprovacoes",
  ];
  const rotasSomenteAdmin = [
    "/estudio-ia",
    "/criar-curso",
    "/informacoes",
    "/modulo",
    "/edicao",
    "/finalizacao",
  ];
  const rotasSomenteGestao = [
    "/gestao",
    "/painel-gestor",
    "/creator",
  ];

  if (rotasSomenteSuperAdmin.includes(caminhoBase)) {
    return nivel === "SUPER_ADMIN";
  }
  if (rotasSomenteAdmin.includes(caminhoBase)) {
    return nivel === "ADMIN" || nivel === "SUPER_ADMIN";
  }
  if (rotasSomenteGestao.includes(caminhoBase)) {
    return nivel === "GESTOR" || nivel === "ADMIN" || nivel === "SUPER_ADMIN";
  }
  return true;
}

export function obterAulasVisiveis(curso) {
  return [...(curso?.recursos || [])].sort(
    (a, b) => (a.ordem || 0) - (b.ordem || 0)
  );
}

export function lerProgressoLocal(uid, cursoId) {
  try {
    const concluidas = JSON.parse(
      localStorage.getItem(`remixe_aulas_concluidas_${uid}_${cursoId}`) || "[]"
    );
    const bloqueios = JSON.parse(
      localStorage.getItem(`remixe_quiz_bloqueio_${uid}_${cursoId}`) || "{}"
    );
    return {
      concluidasIds: Array.isArray(concluidas) ? concluidas : [],
      temBloqueioQuiz: Object.values(bloqueios || {}).some(Boolean),
    };
  } catch {
    return { concluidasIds: [], temBloqueioQuiz: false };
  }
}

/**
 * Combina matrículas do backend e progresso local por curso, retornando um Map por cursoId.
 */
export function montarMapaProgressoUsuario(uid, cursos = [], matriculas = []) {
  const mapa = new Map();
  const cursosPorId = new Map(
    (Array.isArray(cursos) ? cursos : [])
      .filter((item) => item?.id)
      .map((item) => [item.id, item])
  );

  if (Array.isArray(matriculas)) {
    for (const mat of matriculas) {
      const c = cursosPorId.get(mat?.curso?.id) || mat?.curso;
      if (!c?.id) continue;
      const aulasVisiveis = obterAulasVisiveis(c);
      const totalAulas = aulasVisiveis.length;
      const localInfo = uid ? lerProgressoLocal(uid, c.id) : { concluidasIds: [], temBloqueioQuiz: false };

      const idsDb = Array.isArray(mat.recursosConcluidos)
        ? mat.recursosConcluidos.map((r) => r.id)
        : [];
      const idsUnificados = Array.from(
        new Set([...idsDb, ...localInfo.concluidasIds])
      ).filter((id) => aulasVisiveis.some((a) => a.id === id));

      const progressoAulasDb = Array.isArray(mat.progressoAulas) ? mat.progressoAulas : [];
      const temBloqueioDb = progressoAulasDb.some((p) => Boolean(p?.bloqueadoRevisao));
      const exigeAvaliacoes =
        String(c?.criterioConclusao || "").toUpperCase() === "AVALIACOES";
      const notaMinima = c?.notaMinimaAprovacao ?? 70;
      const totalTentativasQuiz = Number(mat.totalTentativasQuiz ?? 0);
      const totalAcertosQuiz = Number(mat.totalAcertosQuiz ?? 0);
      const notaAtual =
        totalTentativasQuiz > 0
          ? Math.round(Number(mat.notaAtual ?? (totalAcertosQuiz * 100) / totalTentativasQuiz))
          : 0;

      const pctCalculado =
        totalAulas > 0
          ? Math.min(100, Math.round((idsUnificados.length / totalAulas) * 100))
          : Math.round(Number(mat.progresso) || 0);
      const todasAulasFeitas = totalAulas > 0 && idsUnificados.length >= totalAulas;
      const pendenteMedia = Boolean(
        mat.status !== "CONCLUIDA" &&
          exigeAvaliacoes &&
          todasAulasFeitas &&
          notaAtual < notaMinima
      );

      let progressoFinal = Math.max(
        Math.round(Number(mat.progresso) || 0),
        pctCalculado
      );
      if (pendenteMedia) {
        progressoFinal = 99;
      }

      const concluido =
        mat.status === "CONCLUIDA" ||
        (!exigeAvaliacoes && progressoFinal >= 100) ||
        (exigeAvaliacoes && todasAulasFeitas && notaAtual >= notaMinima);

      mapa.set(c.id, {
        curso: c,
        matriculaId: mat.id,
        dataMatricula: mat.dataMatricula,
        totalAulas,
        aulasConcluidasCount: concluido
          ? totalAulas
          : Math.max(idsUnificados.length, Math.round((progressoFinal / 100) * totalAulas)),
        concluidasIds: concluido ? aulasVisiveis.map((a) => a.id) : idsUnificados,
        progresso: concluido ? 100 : Math.min(99, progressoFinal),
        status: concluido ? "CONCLUIDA" : mat.status || "EM_ANDAMENTO",
        temBloqueioQuiz:
          progressoAulasDb.length > 0 ? temBloqueioDb : localInfo.temBloqueioQuiz,
        progressoAulas: progressoAulasDb,
        totalTentativasQuiz,
        totalAcertosQuiz,
        notaAtual,
        notaMinima,
        exigeAvaliacoes,
        pendenteMedia,
        iniciado: true,
      });
    }
  }

  return mapa;
}

/**
 * Identifica a próxima aula desbloqueada e pendente de conclusão em um curso.
 */
export function obterProximaAulaCurso(curso, concluidasIds = []) {
  const aulasVisiveis = obterAulasVisiveis(curso);
  const totalAulas = aulasVisiveis.length;
  if (totalAulas === 0) return null;

  const setConcluidas = new Set(Array.isArray(concluidasIds) ? concluidasIds : []);
  const idxPendente = aulasVisiveis.findIndex((rec, i) => {
    if (setConcluidas.has(rec.id)) return false;
    if (i === 0) return true;
    return setConcluidas.has(aulasVisiveis[i - 1].id);
  });

  if (idxPendente >= 0) {
    return {
      aula: aulasVisiveis[idxPendente],
      indice: idxPendente,
      totalAulas,
      todasConcluidas: false,
    };
  }

  return {
    aula: aulasVisiveis[0],
    indice: 0,
    totalAulas,
    todasConcluidas: setConcluidas.size >= totalAulas,
  };
}

function parseDataLocal(valor) {
  if (!valor) return null;
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime())
      ? null
      : new Date(valor.getFullYear(), valor.getMonth(), valor.getDate());
  }
  const str = String(valor).trim();
  const matchIsoDia = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (matchIsoDia) {
    return new Date(
      Number(matchIsoDia[1]),
      Number(matchIsoDia[2]) - 1,
      Number(matchIsoDia[3])
    );
  }
  const dt = new Date(str);
  if (Number.isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function formatarDataLocal(data) {
  const dt = parseDataLocal(data);
  if (!dt) return "";
  return dt.toLocaleDateString("pt-BR");
}

/**
 * Verifica se o curso já atende ao critério configurado de conclusão (TODAS_AULAS ou AVALIACOES).
 */
export function verificarRequisitoConclusaoCurso({
  curso,
  aulasConcluidasCount = 0,
  totalAulas = 0,
  notaAtual = 0,
  totalTentativasQuiz = 0,
  statusMatricula = null,
}) {
  const exigeMedia =
    String(curso?.criterioConclusao || "").toUpperCase() === "AVALIACOES";
  const notaMinima = Math.min(100, Math.max(0, Number(curso?.notaMinimaAprovacao ?? 70)));
  const todasAulasFeitas = totalAulas > 0 && aulasConcluidasCount >= totalAulas;
  const mediaArredondada = Math.round(Number(notaAtual) || 0);
  const concluidoNoBanco = statusMatricula === "CONCLUIDA";

  const atingiuMedia =
    concluidoNoBanco ||
    !exigeMedia ||
    (totalTentativasQuiz > 0 && mediaArredondada >= notaMinima);
  const pendenteMedia = Boolean(todasAulasFeitas && exigeMedia && !atingiuMedia);
  const concluidoReal = Boolean(todasAulasFeitas && atingiuMedia);

  return {
    exigeMedia,
    notaMinima,
    notaAtual: mediaArredondada,
    todasAulasFeitas,
    atingiuMedia,
    pendenteMedia,
    concluidoReal,
  };
}

/**
 * Avalia a vigência da turma e o prazo individual do aluno a partir da matrícula.
 */
export function avaliarValidadeCurso(
  curso,
  dataMatricula = null,
  jaConcluido = false
) {
  const nomeTurma = (curso?.nomeTurma || "Turma Atual").trim() || "Turma Atual";
  const prazoDias =
    curso?.prazoDiasAcesso === 0
      ? 0
      : Math.max(0, Number(curso?.prazoDiasAcesso) || 90);

  const agora = new Date();
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());

  const inicio = parseDataLocal(curso?.dataInicioTurma);
  const fimTurma = parseDataLocal(curso?.dataFimTurma);
  const dtMat = parseDataLocal(dataMatricula);

  let limiteMatricula = null;
  if (dtMat && prazoDias > 0) {
    limiteMatricula = new Date(
      dtMat.getFullYear(),
      dtMat.getMonth(),
      dtMat.getDate() + prazoDias
    );
  }

  let dataLimiteEfetiva;
  if (fimTurma && limiteMatricula) {
    dataLimiteEfetiva = fimTurma <= limiteMatricula ? fimTurma : limiteMatricula;
  } else {
    dataLimiteEfetiva = fimTurma || limiteMatricula;
  }

  const naoIniciou = Boolean(inicio && hoje < inicio);
  const turmaEncerrada = Boolean(fimTurma && hoje > fimTurma);
  const acessoExpirado = Boolean(
    !jaConcluido && dataLimiteEfetiva && hoje > dataLimiteEfetiva
  );
  const bloqueado = !jaConcluido && (naoIniciou || turmaEncerrada || acessoExpirado);

  let diasRestantes = null;
  if (dataLimiteEfetiva) {
    diasRestantes = Math.ceil(
      (dataLimiteEfetiva.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  let badgeTexto;
  let resumo;

  if (jaConcluido) {
    badgeTexto = `${nomeTurma} • Concluída`;
    resumo = "Concluído dentro do prazo da turma";
  } else if (naoIniciou) {
    badgeTexto = `Abre em ${formatarDataLocal(inicio)}`;
    resumo = `${nomeTurma} • Abre em ${formatarDataLocal(inicio)}`;
  } else if (turmaEncerrada || acessoExpirado) {
    const refData = formatarDataLocal(dataLimiteEfetiva || fimTurma);
    badgeTexto = "Prazo encerrado";
    resumo = `${nomeTurma} • Encerrado em ${refData}`;
  } else if (dataLimiteEfetiva) {
    const dtFmt = formatarDataLocal(dataLimiteEfetiva);
    if (diasRestantes === 0) {
      badgeTexto = "Último dia";
      resumo = `${nomeTurma} • Encerra hoje (${dtFmt})`;
    } else if (diasRestantes <= 7) {
      badgeTexto = `${flexionar(diasRestantes, "Falta", "Faltam")} ${diasRestantes}d`;
      resumo = `${nomeTurma} • Válido até ${dtFmt} (${pluralizar(diasRestantes, "dia restante", "dias restantes")})`;
    } else {
      badgeTexto = `Até ${dtFmt}`;
      resumo = `${nomeTurma} • Válido até ${dtFmt}`;
    }
  } else if (prazoDias > 0) {
    badgeTexto = `Prazo: ${pluralizar(prazoDias, "dia", "dias")}`;
    resumo = `${nomeTurma} • ${pluralizar(prazoDias, "dia", "dias")} após matrícula`;
  } else {
    badgeTexto = nomeTurma;
    resumo = `${nomeTurma} • Acesso contínuo`;
  }

  return {
    nomeTurma,
    prazoDias,
    inicio,
    fimTurma,
    dataLimiteEfetiva,
    naoIniciou,
    turmaEncerrada,
    acessoExpirado,
    bloqueado,
    diasRestantes,
    badgeTexto,
    resumo,
  };
}
