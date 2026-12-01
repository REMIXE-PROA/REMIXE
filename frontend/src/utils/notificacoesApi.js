import {
  avaliarValidadeCurso,
  montarMapaProgressoUsuario,
  normalizarNivelAcesso,
  obterProximaAulaCurso,
} from "./progressoCurso.js";
import { ROTULOS_DEPARTAMENTO } from "./usuarioUtils.js";
import { carregarPainelFeedbacksGestor } from "./feedbacksApi.js";
import { pluralizar, flexionar } from "./certificadosApi.js";
import { URL_BACKEND } from "./apiConfig.js";

const PRIORIDADE_TOM = {
  urgente: 0,
  alerta: 1,
  andamento: 2,
  novidade: 3,
  gestao: 4,
  conquista: 5,
};

function chaveLidas(usuarioId) {
  return `remixe_notif_lidas_${usuarioId}`;
}

export function lerNotificacoesLidas(usuarioId) {
  if (!usuarioId) return new Set();
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveLidas(usuarioId)) || "[]");
    return new Set(Array.isArray(salvo) ? salvo : []);
  } catch {
    return new Set();
  }
}

export function salvarNotificacoesLidas(usuarioId, idsSet) {
  if (!usuarioId) return;
  try {
    const lista = Array.from(idsSet).slice(-120);
    localStorage.setItem(chaveLidas(usuarioId), JSON.stringify(lista));
  } catch {
    // ignore storage quota errors
  }
}

function cursoEhRecente(curso, diasLimite = 14) {
  if (!curso?.dataCriacao) return true;
  const dt = new Date(curso.dataCriacao);
  if (Number.isNaN(dt.getTime())) return false;
  const diffDias = (Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24);
  return diffDias <= diasLimite;
}

export function montarNotificacoesDoUsuario({
  usuario,
  cursos = [],
  matriculas = [],
  usuariosEmpresa = [],
  empresaInfo = null,
  painelFeedbacks = null,
}) {
  if (!usuario?.id) return [];

  const nivel = normalizarNivelAcesso(usuario);
  const ehGestao = ["GESTOR", "ADMIN", "SUPER_ADMIN"].includes(nivel);
  const podeEditarConteudo = nivel === "ADMIN" || nivel === "SUPER_ADMIN";
  const podeAprovar = nivel === "SUPER_ADMIN";
  const deptUsuario = usuario?.departamento || "";
  const nomeSetorUsuario = ROTULOS_DEPARTAMENTO[deptUsuario] || deptUsuario;

  const listaCursos = Array.isArray(cursos) ? cursos : [];
  const progressoMapa = montarMapaProgressoUsuario(usuario.id, listaCursos, matriculas);
  const notificacoes = [];

  // 1. Gestão: ocupação de licenças, pendências de aprovação e reportes dos alunos
  if (ehGestao) {
    const empresa = empresaInfo || usuario?.empresa;
    const limiteLicencas = Number(empresa?.limiteUsuarios || 0);
    const totalUsuariosEmpresa = Array.isArray(usuariosEmpresa)
      ? usuariosEmpresa.length
      : 0;

    if (limiteLicencas > 0 && totalUsuariosEmpresa > 0) {
      const ocupacaoPct = Math.round((totalUsuariosEmpresa / limiteLicencas) * 100);
      const restantes = Math.max(0, limiteLicencas - totalUsuariosEmpresa);
      const nomePlano = empresa?.plano || "CORPORATE";

      if (ocupacaoPct >= 100) {
        notificacoes.push({
          id: `licencas-esgotadas-${totalUsuariosEmpresa}-${limiteLicencas}`,
          tom: "urgente",
          icone: "⚠️",
          tag: "Licenças",
          titulo: `Limite de licenças atingido (${totalUsuariosEmpresa}/${limiteLicencas})`,
          mensagem: `Todas as licenças do plano ${nomePlano} estão ocupadas. Revise os usuários ativos ou solicite upgrade.`,
          ctaTexto: podeAprovar ? "Gerenciar acessos" : "Ver painel",
          destino: podeAprovar ? "/Funcionarios" : "/creator",
        });
      } else if (ocupacaoPct >= 75 || restantes <= 3) {
        notificacoes.push({
          id: `licencas-aviso-${totalUsuariosEmpresa}-${limiteLicencas}`,
          tom: "alerta",
          icone: "🪪",
          tag: "Licenças",
          titulo: `Licenças corporativas perto do limite (${ocupacaoPct}%)`,
          mensagem: `${totalUsuariosEmpresa} de ${pluralizar(limiteLicencas, "licença utilizada", "licenças utilizadas")} no plano ${nomePlano} — ${flexionar(restantes, "resta", "restam")} ${restantes}.`,
          ctaTexto: podeAprovar ? "Revisar equipe" : "Ver painel",
          destino: podeAprovar ? "/Funcionarios" : "/creator",
        });
      }
    }

    if (podeAprovar && Array.isArray(usuariosEmpresa)) {
      const pendentesAprovacao = usuariosEmpresa.filter((u) => u?.ativo === false).length;
      if (pendentesAprovacao > 0) {
        notificacoes.push({
          id: `aprovacao-pendente-${pendentesAprovacao}`,
          tom: "alerta",
          icone: "👥",
          tag: "Acessos",
          titulo: `${pluralizar(pendentesAprovacao, "colaborador", "colaboradores")} aguardando aprovação`,
          mensagem: "Novos cadastros precisam da sua liberação para acessar os treinamentos da empresa.",
          ctaTexto: "Aprovar agora",
          destino: "/Funcionarios",
        });
      }
    }

    const resumoFb = painelFeedbacks?.resumo;
    const reportesPendentes =
      Number(resumoFb?.reportesAbertos || 0) + Number(resumoFb?.reportesEmAnalise || 0);
    if (podeEditarConteudo && reportesPendentes > 0) {
      notificacoes.push({
        id: `reportes-gestao-${reportesPendentes}`,
        tom: "urgente",
        icone: "⚑",
        tag: "Reportes",
        titulo: `${pluralizar(reportesPendentes, "reporte", "reportes")} de erro para revisar`,
        mensagem: "Colaboradores sinalizaram problema em material, PDF ou questão de quiz.",
        ctaTexto: "Abrir reportes",
        destino: "/creator#painel-feedbacks-gestor",
      });
    }
  }

  // 2. Prazos / licenças de cursos próximos do vencimento + continuação de cursos em andamento
  const emAndamentoLista = [];
  const concluidosComCertificado = [];
  const cursosComPrazoAlertado = new Set();

  for (const curso of listaCursos) {
    if (!curso?.id) continue;
    const prog = progressoMapa.get(curso.id);
    const concluido = Boolean(prog?.status === "CONCLUIDA" || prog?.progresso >= 100);
    const validade = avaliarValidadeCurso(curso, prog?.dataMatricula || null, concluido);

    if (
      prog?.iniciado &&
      !concluido &&
      !validade.bloqueado &&
      validade.diasRestantes !== null &&
      validade.diasRestantes >= 0 &&
      validade.diasRestantes <= 7
    ) {
      cursosComPrazoAlertado.add(curso.id);
      const dias = validade.diasRestantes;
      notificacoes.push({
        id: `prazo-curso-${curso.id}-${dias}d`,
        tom: dias <= 2 ? "urgente" : "alerta",
        icone: "⏳",
        tag: "Prazo do curso",
        titulo:
          dias === 0
            ? `Último dia para concluir: ${curso.titulo}`
            : `Acesso vence em ${pluralizar(dias, "dia", "dias")}: ${curso.titulo}`,
        mensagem: `${validade.resumo}. Você está em ${prog.progresso || 0}% — retome para não perder o prazo.`,
        ctaTexto: "Continuar agora",
        destino: `/course?id=${curso.id}`,
      });
    } else if (
      ehGestao &&
      curso.ativo !== false &&
      validade.fimTurma &&
      !validade.turmaEncerrada &&
      validade.diasRestantes !== null &&
      validade.diasRestantes >= 0 &&
      validade.diasRestantes <= 7
    ) {
      notificacoes.push({
        id: `turma-gestor-${curso.id}-${validade.diasRestantes}d`,
        tom: "alerta",
        icone: "📅",
        tag: "Turma",
        titulo: `Turma encerrando em breve: ${curso.titulo}`,
        mensagem: `${validade.resumo}. Verifique se os alunos precisam de prorrogação.`,
        ctaTexto: "Gerenciar curso",
        destino: "/creator",
      });
    }

    if (prog?.iniciado && !concluido && !validade.bloqueado) {
      emAndamentoLista.push({ curso, prog });
    }

    if (concluido && curso.emitirCertificado !== false) {
      concluidosComCertificado.push(curso);
    }
  }

  emAndamentoLista.sort((a, b) => (b.prog.progresso || 0) - (a.prog.progresso || 0));

  for (const { curso, prog } of emAndamentoLista.slice(0, 3)) {
    if (prog.pendenteMedia) {
      notificacoes.push({
        id: `nota-pendente-${curso.id}-${prog.notaAtual}`,
        tom: "alerta",
        icone: "🎯",
        tag: "Quiz",
        titulo: `Falta atingir a média em ${curso.titulo}`,
        mensagem: `Média atual: ${prog.notaAtual}% (mínimo ${prog.notaMinima}%). Pratique novas questões para liberar seu certificado.`,
        ctaTexto: "Ir para o Quiz",
        destino: `/course?id=${curso.id}&modo=fixacao`,
      });
      continue;
    }

    if (prog.temBloqueioQuiz) {
      notificacoes.push({
        id: `quiz-bloqueado-${curso.id}`,
        tom: "alerta",
        icone: "🔁",
        tag: "Revisão",
        titulo: `Revisão necessária no quiz: ${curso.titulo}`,
        mensagem: "Revise rapidamente um material da aula para desbloquear novas tentativas.",
        ctaTexto: "Revisar aula",
        destino: `/course?id=${curso.id}`,
      });
      continue;
    }

    if (cursosComPrazoAlertado.has(curso.id)) {
      continue;
    }

    const prox = obterProximaAulaCurso(curso, prog.concluidasIds);
    const aulaQuery = prox?.aula?.id ? `&aula=${prox.aula.id}` : "";
    const detalheAula = prox?.aula
      ? `Próxima: Aula ${prox.indice + 1} (${prox.aula.titulo})`
      : `${prog.aulasConcluidasCount || 0} de ${prog.totalAulas || 0} aulas feitas`;

    notificacoes.push({
      id: `continuar-curso-${curso.id}-${prog.progresso || 0}`,
      tom: "andamento",
      icone: "▶",
      tag: `${prog.progresso || 0}% concluído`,
      titulo: `Continue: ${curso.titulo}`,
      mensagem: `${detalheAula}.`,
      ctaTexto: "Retomar aula",
      destino: `/course?id=${curso.id}${aulaQuery}`,
    });
  }

  // 3. Novos cursos para o setor (ainda não iniciados pelo usuário)
  const novosCursos = listaCursos
    .filter((curso) => {
      if (!curso?.id || curso.ativo === false) return false;
      const prog = progressoMapa.get(curso.id);
      if (prog?.iniciado) return false;
      const vis = Array.isArray(curso.visibilidade) ? curso.visibilidade : [];
      if (!ehGestao && deptUsuario && vis.length > 0 && !vis.includes(deptUsuario)) {
        return false;
      }
      const val = avaliarValidadeCurso(curso, null, false);
      return !val.turmaEncerrada;
    })
    .sort((a, b) => {
      const visA = Array.isArray(a.visibilidade) ? a.visibilidade : [];
      const visB = Array.isArray(b.visibilidade) ? b.visibilidade : [];
      const setorA = deptUsuario && visA.includes(deptUsuario) ? 1 : 0;
      const setorB = deptUsuario && visB.includes(deptUsuario) ? 1 : 0;
      if (setorB !== setorA) return setorB - setorA;
      return (b.id || 0) - (a.id || 0);
    });

  for (const curso of novosCursos.slice(0, 3)) {
    const vis = Array.isArray(curso.visibilidade) ? curso.visibilidade : [];
    const exclusivoSetor = deptUsuario && vis.includes(deptUsuario);
    const recente = cursoEhRecente(curso, 14);
    const qtdAulas = Array.isArray(curso.recursos) ? curso.recursos.length : 0;
    const carga = curso.cargaHoraria || 1;

    notificacoes.push({
      id: `novo-curso-${curso.id}`,
      tom: "novidade",
      icone: "✨",
      tag: exclusivoSetor
        ? `Setor ${nomeSetorUsuario}`
        : recente
        ? "Novo curso"
        : "Recomendado",
      titulo: exclusivoSetor
        ? `Novo curso para ${nomeSetorUsuario}: ${curso.titulo}`
        : `Novo treinamento disponível: ${curso.titulo}`,
      mensagem: `${pluralizar(qtdAulas, "aula", "aulas")} • Carga horária de ${carga}h.${
        curso.subDescricao ? ` ${curso.subDescricao}` : ""
      }`,
      ctaTexto: "Ver curso e matricular",
      destino: `/presentation?id=${curso.id}`,
    });
  }

  // 4. Certificado liberado para emissão
  for (const curso of concluidosComCertificado.slice(0, 1)) {
    notificacoes.push({
      id: `certificado-${curso.id}`,
      tom: "conquista",
      icone: "🏆",
      tag: "Certificado",
      titulo: `Certificado disponível: ${curso.titulo}`,
      mensagem: "Você concluiu 100% deste treinamento. Acesse Meu Aprendizado para emitir ou baixar em PDF.",
      ctaTexto: "Ver certificado",
      destino: "/meus-cursos",
    });
  }

  notificacoes.sort(
    (a, b) => (PRIORIDADE_TOM[a.tom] ?? 9) - (PRIORIDADE_TOM[b.tom] ?? 9)
  );

  return notificacoes;
}

export async function buscarNotificacoesUsuario(usuario) {
  if (!usuario?.id) return [];

  const nivel = normalizarNivelAcesso(usuario);
  const ehGestao = ["GESTOR", "ADMIN", "SUPER_ADMIN"].includes(nivel);
  const empresaId = usuario?.empresa?.id || null;

  const endpointCursos = empresaId
    ? `${URL_BACKEND}/cursos/empresa/${empresaId}`
    : `${URL_BACKEND}/cursos`;

  const endpointUsuarios = empresaId
    ? `${URL_BACKEND}/usuarios/empresa/${empresaId}`
    : `${URL_BACKEND}/usuarios`;

  const [resCursos, resMatriculas, resUsuarios, resEmpresas, resFeedbacks] =
    await Promise.allSettled([
      fetch(endpointCursos),
      fetch(`${URL_BACKEND}/matriculas/aluno/${usuario.id}`),
      ehGestao ? fetch(endpointUsuarios) : Promise.resolve(null),
      ehGestao ? fetch(`${URL_BACKEND}/empresas`) : Promise.resolve(null),
      ehGestao
        ? carregarPainelFeedbacksGestor(usuario.id, empresaId)
        : Promise.resolve(null),
    ]);

  let cursos = [];
  if (resCursos.status === "fulfilled" && resCursos.value?.ok) {
    const dados = await resCursos.value.json();
    cursos = Array.isArray(dados) ? dados : [];
  }

  let matriculas = [];
  if (resMatriculas.status === "fulfilled" && resMatriculas.value?.ok) {
    const dados = await resMatriculas.value.json();
    matriculas = Array.isArray(dados) ? dados : [];
  }

  let usuariosEmpresa = [];
  if (resUsuarios.status === "fulfilled" && resUsuarios.value?.ok) {
    const dados = await resUsuarios.value.json();
    usuariosEmpresa = Array.isArray(dados) ? dados : [];
  }

  let empresaInfo = usuario?.empresa || null;
  if (resEmpresas.status === "fulfilled" && resEmpresas.value?.ok) {
    const listaEmp = await resEmpresas.value.json();
    if (Array.isArray(listaEmp) && listaEmp.length > 0) {
      if (empresaId) {
        empresaInfo = listaEmp.find((e) => e.id === empresaId) || empresaInfo;
      } else {
        const limiteTotal = listaEmp.reduce(
          (acc, e) => acc + (Number(e?.limiteUsuarios) || 0),
          0
        );
        empresaInfo = {
          ...listaEmp[0],
          limiteUsuarios: limiteTotal || listaEmp[0].limiteUsuarios,
        };
      }
    }
  }

  const painelFeedbacks =
    resFeedbacks.status === "fulfilled" ? resFeedbacks.value : null;

  return montarNotificacoesDoUsuario({
    usuario,
    cursos,
    matriculas,
    usuariosEmpresa,
    empresaInfo,
    painelFeedbacks,
  });
}
