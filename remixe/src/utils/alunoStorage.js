import { lerUsuarioLogado } from "./progressoCurso";
import { URL_BACKEND } from "./apiConfig";

const uidsSincronizadosSessao = new Set();

export function obterUidAluno(usuarioInformado = null) {
  const u = usuarioInformado || lerUsuarioLogado();
  return u?.id ? String(u.id) : "anon";
}

function lerJsonSeguro(chave, padrao) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : padrao;
  } catch {
    return padrao;
  }
}

export const EVENTO_ALUNO_STORAGE = "remixe-aluno-storage-changed";

function enviarSnapshotServidorAsync(uid) {
  if (!uid || uid === "anon" || !/^\d+$/.test(String(uid))) return;
  try {
    const payload = {
      favoritas: lerJsonSeguro(`remixe_aulas_favoritas_${uid}`, []),
      notas: lerJsonSeguro(`remixe_notas_aulas_${uid}`, {}),
      gamificacao: lerJsonSeguro(`remixe_gamificacao_${uid}`, {}),
    };
    fetch(`${URL_BACKEND}/usuarios/${uid}/dados-aluno`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    // ignora erro de rede em background
  }
}

export function sincronizarDadosAlunoServidor(uid) {
  if (!uid || uid === "anon" || !/^\d+$/.test(String(uid))) return;
  if (uidsSincronizadosSessao.has(String(uid))) return;
  uidsSincronizadosSessao.add(String(uid));

  fetch(`${URL_BACKEND}/usuarios/${uid}/dados-aluno`)
    .then((r) => (r.ok ? r.json() : null))
    .then((remoto) => {
      if (!remoto || typeof remoto !== "object") return;
      let alterou = false;

      if (Array.isArray(remoto.favoritas) && remoto.favoritas.length > 0) {
        const locais = lerJsonSeguro(`remixe_aulas_favoritas_${uid}`, []);
        if (!Array.isArray(locais) || locais.length === 0) {
          localStorage.setItem(
            `remixe_aulas_favoritas_${uid}`,
            JSON.stringify(remoto.favoritas)
          );
          alterou = true;
        }
      }

      if (remoto.notas && typeof remoto.notas === "object") {
        const locais = lerJsonSeguro(`remixe_notas_aulas_${uid}`, {});
        const mesclado = { ...remoto.notas, ...(locais || {}) };
        if (Object.keys(mesclado).length > Object.keys(locais || {}).length) {
          localStorage.setItem(
            `remixe_notas_aulas_${uid}`,
            JSON.stringify(mesclado)
          );
          alterou = true;
        }
      }

      if (remoto.gamificacao && typeof remoto.gamificacao === "object") {
        const localGami = lerJsonSeguro(`remixe_gamificacao_${uid}`, {});
        if ((Number(remoto.gamificacao.xp) || 0) > (Number(localGami?.xp) || 0)) {
          localStorage.setItem(
            `remixe_gamificacao_${uid}`,
            JSON.stringify({ ...remoto.gamificacao, ...localGami, xp: remoto.gamificacao.xp })
          );
          alterou = true;
        }
      }

      if (alterou && typeof window !== "undefined") {
        window.dispatchEvent(new Event(EVENTO_ALUNO_STORAGE));
      }
    })
    .catch(() => {});
}

function gravarJsonSeguro(chave, valor, uidParaSync = null) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(EVENTO_ALUNO_STORAGE));
    }
    if (uidParaSync) {
      enviarSnapshotServidorAsync(uidParaSync);
    }
  } catch (err) {
    console.warn("Não foi possível persistir no localStorage:", err);
  }
}

// ---------- Preferências de Leitura e Player ----------

const PREF_PADRAO = {
  modoLeitura: false,
  tamanhoFonte: "normal",
  abaPreferida: "original",
  velocidade: 1,
};

export function lerPreferenciasEstudo(uid) {
  const salvo = lerJsonSeguro(`remixe_pref_estudo_${uid}`, {});
  return { ...PREF_PADRAO, ...(salvo && typeof salvo === "object" ? salvo : {}) };
}

export function salvarPreferenciasEstudo(uid, parcial) {
  const atual = lerPreferenciasEstudo(uid);
  const proximo = { ...atual, ...parcial };
  gravarJsonSeguro(`remixe_pref_estudo_${uid}`, proximo);
  return proximo;
}

export function aplicarModoLeituraGlobal(ativo) {
  if (typeof document === "undefined") return;
  if (ativo) {
    document.documentElement.dataset.readingFont = "lexend";
  } else {
    delete document.documentElement.dataset.readingFont;
  }
}

// ---------- Aulas Favoritas ----------

export function lerAulasFavoritas(uid) {
  sincronizarDadosAlunoServidor(uid);
  const lista = lerJsonSeguro(`remixe_aulas_favoritas_${uid}`, []);
  return Array.isArray(lista) ? lista : [];
}

export function alternarAulaFavorita(uid, item) {
  if (!item?.recursoId) return lerAulasFavoritas(uid);
  const lista = lerAulasFavoritas(uid);
  const existe = lista.some((f) => f.recursoId === item.recursoId);
  const novaLista = existe
    ? lista.filter((f) => f.recursoId !== item.recursoId)
    : [
        {
          cursoId: item.cursoId,
          cursoTitulo: item.cursoTitulo || "Curso REMIXE",
          recursoId: item.recursoId,
          recursoTitulo: item.recursoTitulo || "Aula",
          adicionadoEm: new Date().toISOString(),
        },
        ...lista,
      ];
  gravarJsonSeguro(`remixe_aulas_favoritas_${uid}`, novaLista, uid);
  return novaLista;
}

// ---------- Anotações Pessoais por Aula ----------

export function lerTodasNotasAulas(uid) {
  sincronizarDadosAlunoServidor(uid);
  const mapa = lerJsonSeguro(`remixe_notas_aulas_${uid}`, {});
  return mapa && typeof mapa === "object" ? mapa : {};
}

export function lerNotaAula(uid, recursoId) {
  if (!recursoId) return "";
  const mapa = lerTodasNotasAulas(uid);
  return mapa[String(recursoId)]?.texto || "";
}

export function salvarNotaAula(uid, info, texto) {
  if (!info?.recursoId) return {};
  const mapa = lerTodasNotasAulas(uid);
  const chave = String(info.recursoId);
  if (!texto || !texto.trim()) {
    delete mapa[chave];
  } else {
    mapa[chave] = {
      cursoId: info.cursoId,
      cursoTitulo: info.cursoTitulo || "Curso REMIXE",
      recursoId: info.recursoId,
      recursoTitulo: info.recursoTitulo || "Aula",
      texto,
      atualizadoEm: new Date().toISOString(),
    };
  }
  gravarJsonSeguro(`remixe_notas_aulas_${uid}`, mapa, uid);
  return mapa;
}

// ---------- Gamificação, Streak e Histórico do Quiz ----------

const GAMI_PADRAO = {
  xp: 0,
  diasEstudo: [],
  totalTentativasQuiz: 0,
  acertosQuiz: 0,
  acertosPrimeira: 0,
  aulasPremiadas: [],
  cursosPremiados: [],
  aulasComErroQuiz: [],
  historicoQuizzes: [],
};

export function lerGamificacao(uid) {
  sincronizarDadosAlunoServidor(uid);
  const salvo = lerJsonSeguro(`remixe_gamificacao_${uid}`, {});
  return {
    ...GAMI_PADRAO,
    ...(salvo && typeof salvo === "object" ? salvo : {}),
  };
}

function hojeIsoDia() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function garantirDiaHoje(gami) {
  const hoje = hojeIsoDia();
  const dias = Array.isArray(gami.diasEstudo) ? [...gami.diasEstudo] : [];
  if (!dias.includes(hoje)) {
    dias.push(hoje);
  }
  return { ...gami, diasEstudo: dias.slice(-60) };
}

export function registrarResultadoQuiz(
  uid,
  { cursoId, cursoTitulo, recursoId, tituloAula, acertou }
) {
  let gami = garantirDiaHoje(lerGamificacao(uid));
  const aulasComErro = Array.isArray(gami.aulasComErroQuiz) ? [...gami.aulasComErroQuiz] : [];
  const jaErrouAntes = recursoId ? aulasComErro.includes(recursoId) : false;

  gami.totalTentativasQuiz = (gami.totalTentativasQuiz || 0) + 1;

  if (acertou) {
    gami.acertosQuiz = (gami.acertosQuiz || 0) + 1;
    const foiDePrimeira = !jaErrouAntes;
    if (foiDePrimeira) {
      gami.acertosPrimeira = (gami.acertosPrimeira || 0) + 1;
    }
    const aulasPrem = Array.isArray(gami.aulasPremiadas) ? [...gami.aulasPremiadas] : [];
    if (recursoId && !aulasPrem.includes(recursoId)) {
      aulasPrem.push(recursoId);
      gami.xp = (gami.xp || 0) + (foiDePrimeira ? 35 : 20);
      gami.aulasPremiadas = aulasPrem;
    }
  } else if (recursoId && !jaErrouAntes) {
    aulasComErro.push(recursoId);
    gami.aulasComErroQuiz = aulasComErro;
  }

  const hist = Array.isArray(gami.historicoQuizzes) ? [...gami.historicoQuizzes] : [];
  hist.unshift({
    cursoId,
    cursoTitulo: cursoTitulo || "Curso REMIXE",
    recursoId,
    tituloAula: tituloAula || "Aula",
    acertou,
    data: new Date().toISOString(),
  });
  gami.historicoQuizzes = hist.slice(0, 20);

  gravarJsonSeguro(`remixe_gamificacao_${uid}`, gami, uid);
  return gami;
}

export function registrarConclusaoCursoGamificacao(uid, cursoId) {
  let gami = garantirDiaHoje(lerGamificacao(uid));
  const cursosPrem = Array.isArray(gami.cursosPremiados) ? [...gami.cursosPremiados] : [];
  if (cursoId && !cursosPrem.includes(cursoId)) {
    cursosPrem.push(cursoId);
    gami.cursosPremiados = cursosPrem;
    gami.xp = (gami.xp || 0) + 50;
    gravarJsonSeguro(`remixe_gamificacao_${uid}`, gami, uid);
  }
  return gami;
}

export function calcularStreakDias(diasEstudo = []) {
  if (!Array.isArray(diasEstudo) || diasEstudo.length === 0) return 0;
  const setDias = new Set(diasEstudo);
  const cursor = new Date();
  const formatar = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  if (!setDias.has(formatar(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!setDias.has(formatar(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (setDias.has(formatar(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function calcularConquistas({
  gami,
  totalAulasConcluidas,
  totalCursosConcluidos,
  totalNotas,
  totalFavoritas,
}) {
  const streak = calcularStreakDias(gami?.diasEstudo);
  const xp = Number(gami?.xp) || 0;

  return [
    {
      id: "primeira_aula",
      icone: "🎯",
      titulo: "Primeiro Passo",
      descricao: "Concluiu sua primeira aula com aprovação no quiz",
      desbloqueada: totalAulasConcluidas >= 1 || (gami?.aulasPremiadas?.length || 0) >= 1,
    },
    {
      id: "na_mosca",
      icone: "⚡",
      titulo: "Na Mosca",
      descricao: "Acertou um quiz logo na primeira tentativa",
      desbloqueada: (gami?.acertosPrimeira || 0) >= 1,
    },
    {
      id: "foco_total",
      icone: "🔥",
      titulo: "Maratonista de Estudos",
      descricao: "Alcançou 100+ XP ou 3 aulas concluídas",
      desbloqueada: xp >= 100 || totalAulasConcluidas >= 3,
    },
    {
      id: "consistencia",
      icone: "📅",
      titulo: "Ritmo Constante",
      descricao: "Manteve estudos ativos por 2 ou mais dias",
      desbloqueada: streak >= 2 || (gami?.diasEstudo?.length || 0) >= 2,
    },
    {
      id: "anotador",
      icone: "📝",
      titulo: "Aprendiz Organizado",
      descricao: "Registrou anotações pessoais ou favoritou aulas",
      desbloqueada: totalNotas >= 1 || totalFavoritas >= 1,
    },
    {
      id: "certificado",
      icone: "🏆",
      titulo: "Especialista Certificado",
      descricao: "Concluiu 100% de um curso na plataforma",
      desbloqueada: totalCursosConcluidos >= 1,
    },
  ];
}
