import { useMemo, useState } from"react";
import { Link } from"react-router-dom";
import { DEPARTAMENTOS, ROTULOS_DEPARTAMENTO } from"./dashboardMetrics";
import { pluralizar } from"../../utils/certificadosApi";
import {
  MODALIDADES_APRENDIZAGEM,
  obterMetaModalidade,
} from"../../utils/telemetriaAprendizagem";
import IconeModalidade from"../common/IconeModalidade";

function obterIniciais(nome) {
  if (!nome) return"AL";
  const partes = String(nome).trim().split(/\s+/);
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function formatarDataCurta(iso) {
  if (!iso) return"—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return"—";
  return dt.toLocaleDateString("pt-BR");
}

function descobrirAulaAtual(matricula, cursoObj) {
  const recursos = [...(cursoObj?.recursos || matricula?.curso?.recursos || [])].sort(
    (a, b) => (a.ordem || 0) - (b.ordem || 0)
  );
  if (recursos.length === 0) {
    return { rotulo:"Sem aulas cadastradas", concluido: false };
  }

  const concluidosIds = new Set(
    Array.isArray(matricula?.recursosConcluidos)
      ? matricula.recursosConcluidos.map((r) => r?.id).filter(Boolean)
      : []
  );

  if (
    matricula?.status ==="CONCLUIDA" ||
    Number(matricula?.progresso || 0) >= 100 ||
    (recursos.length > 0 && concluidosIds.size >= recursos.length)
  ) {
    return {
      rotulo:"Todas as aulas concluídas",
      concluido: true,
    };
  }

  // Verifica se há registro de progresso recente em progressoAulas
  const progressos = Array.isArray(matricula?.progressoAulas)
    ? [...matricula.progressoAulas]
        .filter((p) => p?.ultimoAcesso)
        .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso))
    : [];

  if (progressos.length > 0) {
    const ultimoRecId = progressos[0]?.recurso?.id;
    const aulaRecente = recursos.find((r) => r.id === ultimoRecId && !concluidosIds.has(r.id));
    if (aulaRecente) {
      return {
        rotulo:`Aula ${aulaRecente.ordem || 1}: ${aulaRecente.titulo}`,
        concluido: false,
      };
    }
  }

  const proximaAula = recursos.find((r) => !concluidosIds.has(r.id)) || recursos[0];
  return {
    rotulo:`Aula ${proximaAula.ordem || 1}: ${proximaAula.titulo}`,
    concluido: false,
  };
}

function AcompanhamentoAlunosSection({
  matriculas = [],
  cursos = [],
  usuarios = [],
  carregando = false,
}) {
  const [busca, setBusca] = useState("");
  const [filtroCursoId, setFiltroCursoId] = useState("TODOS");
  const [filtroDept, setFiltroDept] = useState("TODOS");
  const [filtroStatus, setFiltroStatus] = useState("TODOS");
  const [filtroFormato, setFiltroFormato] = useState("TODOS");

  const cursosPorId = useMemo(
    () => new Map(cursos.map((c) => [c.id, c])),
    [cursos]
  );

  const usuariosPorId = useMemo(
    () => new Map(usuarios.map((u) => [u.id, u])),
    [usuarios]
  );

  const registros = useMemo(() => {
    return matriculas
      .filter((m) => m?.aluno && m?.curso)
      .map((m) => {
        const cursoCompleto = cursosPorId.get(m.curso.id) || m.curso;
        const totalAulas = Array.isArray(cursoCompleto?.recursos)
          ? cursoCompleto.recursos.length
          : 0;
        const aulasConcluidas = Array.isArray(m.recursosConcluidos)
          ? m.recursosConcluidos.length
          : 0;
        const progressoCalculado =
          totalAulas > 0
            ? Math.min(
                100,
                Math.max(
                  Math.round(Number(m.progresso || 0)),
                  Math.round((aulasConcluidas / totalAulas) * 100)
                )
              )
            : Math.round(Number(m.progresso || 0));
        const concluida =
          m.status ==="CONCLUIDA" || progressoCalculado >= 100;
        const infoAula = descobrirAulaAtual(m, cursoCompleto);
        const dept = m.aluno?.departamento ||"";
        const usuarioRef = usuariosPorId.get(m.aluno?.id) || m.aluno;
        const perfilApr =
          m.aluno?.perfilAprendizagem ||
          usuarioRef?.perfilAprendizagem ||
          null;
        const formatoPreferido = perfilApr?.formatoPreferido ||"EM_DESCOBERTA";
        const metaFormato = obterMetaModalidade(formatoPreferido);

        return {
          id: m.id,
          alunoId: m.aluno?.id,
          alunoNome: m.aluno?.nome ||"Colaborador",
          alunoEmail: m.aluno?.email ||"",
          alunoCargo: m.aluno?.cargo ||"",
          departamento: dept,
          departamentoRotulo: ROTULOS_DEPARTAMENTO[dept] || dept ||"Geral",
          cursoId: m.curso?.id,
          cursoTitulo: cursoCompleto?.titulo || m.curso?.titulo ||"Curso",
          totalAulas,
          aulasConcluidas,
          progresso: progressoCalculado,
          concluida,
          aulaAtualRotulo: infoAula.rotulo,
          dataMatricula: m.dataMatricula,
          notaQuiz:
            Number(m.totalTentativasQuiz || 0) > 0 && m.notaAtual != null
              ? Math.round(Number(m.notaAtual))
              : null,
          formatoPreferido,
          rotuloFormato: perfilApr?.rotuloFormato || metaFormato.rotulo,
          estiloCognitivo: perfilApr?.estiloCognitivo || metaFormato.estiloCognitivo,
          percentualFormato: Number(perfilApr?.percentualDominante || 0),
          metaFormato,
        };
      })
      .sort((a, b) => {
        if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
        return b.progresso - a.progresso || (b.id || 0) - (a.id || 0);
      });
  }, [matriculas, cursosPorId, usuariosPorId]);

  const mapaFormatosEquipe = useMemo(() => {
    const porAluno = new Map();
    for (const u of usuarios) {
      if (u?.id && u?.ativo !== false && u?.perfilAprendizagem?.formatoPreferido) {
        porAluno.set(u.id, u.perfilAprendizagem.formatoPreferido);
      }
    }
    for (const r of registros) {
      if (r.alunoId && !porAluno.has(r.alunoId)) {
        porAluno.set(r.alunoId, r.formatoPreferido);
      }
    }
    const contagem = {};
    for (const mod of MODALIDADES_APRENDIZAGEM) {
      contagem[mod.id] = 0;
    }
    let calibrados = 0;
    for (const fmt of porAluno.values()) {
      if (fmt && fmt !=="EM_DESCOBERTA" && fmt in contagem) {
        contagem[fmt] += 1;
        calibrados += 1;
      }
    }
    return { contagem, calibrados, totalMonitorados: porAluno.size };
  }, [usuarios, registros]);

  const registrosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return registros.filter((r) => {
      if (filtroCursoId !=="TODOS" && String(r.cursoId) !== String(filtroCursoId)) {
        return false;
      }
      if (filtroDept !=="TODOS" && r.departamento !== filtroDept) {
        return false;
      }
      if (filtroStatus ==="ANDAMENTO" && r.concluida) {
        return false;
      }
      if (filtroStatus ==="CONCLUIDOS" && !r.concluida) {
        return false;
      }
      if (filtroFormato !=="TODOS" && r.formatoPreferido !== filtroFormato) {
        return false;
      }
      if (!termo) return true;
      return [
        r.alunoNome,
        r.alunoEmail,
        r.alunoCargo,
        r.departamentoRotulo,
        r.cursoTitulo,
        r.aulaAtualRotulo,
        r.rotuloFormato,
        r.estiloCognitivo,
      ]
        .filter(Boolean)
        .join("")
        .toLowerCase()
        .includes(termo);
    });
  }, [registros, busca, filtroCursoId, filtroDept, filtroStatus, filtroFormato]);

  const resumo = useMemo(() => {
    const alunosUnicos = new Set(registros.map((r) => r.alunoId).filter(Boolean)).size;
    const emAndamento = registros.filter((r) => !r.concluida).length;
    const concluidos = registros.filter((r) => r.concluida).length;
    const somaProg = registros.reduce((acc, r) => acc + r.progresso, 0);
    const mediaProgresso =
      registros.length > 0 ? Math.round(somaProg / registros.length) : 0;
    const totalColaboradoresAtivos = usuarios.filter((u) => u?.ativo !== false).length;

    return {
      alunosUnicos,
      totalColaboradoresAtivos,
      emAndamento,
      concluidos,
      mediaProgresso,
    };
  }, [registros, usuarios]);

  const temFiltro =
    busca.trim() !=="" ||
    filtroCursoId !=="TODOS" ||
    filtroDept !=="TODOS" ||
    filtroStatus !=="TODOS" ||
    filtroFormato !=="TODOS";

  const limparFiltros = () => {
    setBusca("");
    setFiltroCursoId("TODOS");
    setFiltroDept("TODOS");
    setFiltroStatus("TODOS");
    setFiltroFormato("TODOS");
  };

  return (
<section
      id="acompanhamento-alunos-gestor"
      style={{ width:"90%", margin:"0 auto 28px auto" }}
      aria-label="Quem está assistindo o quê"
    >
<div
        style={{
          backgroundColor:"var(--rx-bg-surface)",
          border:"1px solid var(--rx-border-subtle)",
          borderRadius:"22px",
          padding:"24px 26px",
          boxShadow:"0 8px 24px rgba(15, 23, 42, 0.06)",
        }}
      >
<div
          style={{
            display:"flex",
            flexWrap:"wrap",
            alignItems:"flex-start",
            justifyContent:"space-between",
            gap:"16px",
            marginBottom:"18px",
          }}
        >
<div>
<span
              style={{
                display:"inline-block",
                padding:"4px 11px",
                borderRadius:"999px",
                backgroundColor:"var(--rx-primary-soft)",
                border:"1px solid var(--rx-primary-border)",
                color:"var(--rx-accent-text)",
                fontSize:"0.73rem",
                fontWeight: 800,
                letterSpacing:"0.04em",
                textTransform:"uppercase",
                marginBottom:"8px",
              }}
            >
              Monitoramento em Tempo Real
</span>
<h2
              style={{
                margin:"0 0 4px 0",
                fontSize:"1.28rem",
                fontWeight: 800,
                color:"var(--rx-text-primary)",
              }}
            >
              Quem Está Assistindo o Quê ({registrosFiltrados.length})
</h2>
<p
              style={{
                margin: 0,
                fontSize:"0.88rem",
                color:"var(--rx-text-muted)",
              }}
            >
              Acompanhe quais colaboradores estão matriculados em cada curso, a aula atual que estão estudando e o progresso individual.
</p>
</div>

<div
            style={{
              display:"flex",
              flexWrap:"wrap",
              gap:"10px",
            }}
          >
<div
              style={{
                padding:"10px 14px",
                borderRadius:"14px",
                backgroundColor:"var(--rx-bg-subtle)",
                border:"1px solid var(--rx-border-subtle)",
                minWidth:"130px",
              }}
            >
<div style={{ fontSize:"0.73rem", color:"var(--rx-text-soft)", fontWeight: 700 }}>
                Alunos Assistindo
</div>
<div style={{ fontSize:"1.15rem", fontWeight: 800, color:"var(--rx-text-primary)" }}>
                {carregando ?"—" : resumo.alunosUnicos}
<span style={{ fontSize:"0.78rem", fontWeight: 600, color:"var(--rx-text-soft)" }}>
                  {""}
                  / {resumo.totalColaboradoresAtivos}
</span>
</div>
</div>

<div
              style={{
                padding:"10px 14px",
                borderRadius:"14px",
                backgroundColor:"var(--rx-bg-subtle)",
                border:"1px solid var(--rx-border-subtle)",
                minWidth:"125px",
              }}
            >
<div style={{ fontSize:"0.73rem", color:"var(--rx-text-soft)", fontWeight: 700 }}>
                Em Andamento
</div>
<div style={{ fontSize:"1.15rem", fontWeight: 800, color:"var(--rx-blue-text)" }}>
                {carregando ?"—" : resumo.emAndamento}
</div>
</div>

<div
              style={{
                padding:"10px 14px",
                borderRadius:"14px",
                backgroundColor:"var(--rx-bg-subtle)",
                border:"1px solid var(--rx-border-subtle)",
                minWidth:"125px",
              }}
            >
<div style={{ fontSize:"0.73rem", color:"var(--rx-text-soft)", fontWeight: 700 }}>
                Concluídos
</div>
<div style={{ fontSize:"1.15rem", fontWeight: 800, color:"var(--rx-accent-text)" }}>
                {carregando ?"—" : resumo.concluidos}
</div>
</div>

<div
              style={{
                padding:"10px 14px",
                borderRadius:"14px",
                backgroundColor:"var(--rx-bg-subtle)",
                border:"1px solid var(--rx-border-subtle)",
                minWidth:"125px",
              }}
            >
<div style={{ fontSize:"0.73rem", color:"var(--rx-text-soft)", fontWeight: 700 }}>
                Progresso Médio
</div>
<div style={{ fontSize:"1.15rem", fontWeight: 800, color:"var(--rx-text-primary)" }}>
                {carregando ?"—" :`${resumo.mediaProgresso}%`}
</div>
</div>
</div>
</div>

        {/* Mapa de Formatos de Recurso Preferidos da Equipe */}
<div
          style={{
            padding:"14px 16px",
            borderRadius:"16px",
            backgroundColor:"var(--rx-bg-subtle)",
            border:"1px solid var(--rx-border-subtle)",
            marginBottom:"16px",
          }}
        >
<div
            style={{
              display:"flex",
              justifyContent:"space-between",
              alignItems:"center",
              flexWrap:"wrap",
              gap:"8px",
              marginBottom:"10px",
            }}
          >
<div style={{ fontSize:"0.84rem", fontWeight: 800, color:"var(--rx-text-primary)" }}>
              Mapa de Formato de Estudo Preferido por Colaborador
</div>
<span style={{ fontSize:"0.76rem", color:"var(--rx-text-soft)", fontWeight: 600 }}>
              Clique em um formato para filtrar os alunos correspondentes
</span>
</div>
<div
            style={{
              display:"grid",
              gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",
              gap:"8px",
            }}
          >
            {MODALIDADES_APRENDIZAGEM.map((mod) => {
              const qtd = mapaFormatosEquipe.contagem[mod.id] || 0;
              const ativo = filtroFormato === mod.id;
              return (
<button
                  key={mod.id}
                  type="button"
                  onClick={() =>
                    setFiltroFormato((atual) => (atual === mod.id ?"TODOS" : mod.id))
                  }
                  style={{
                    display:"flex",
                    alignItems:"center",
                    justifyContent:"space-between",
                    gap:"8px",
                    padding:"9px 12px",
                    borderRadius:"11px",
                    border: ativo
                      ?`2px solid ${mod.cor}`
                      :"1px solid var(--rx-border-subtle)",
                    backgroundColor: ativo ? mod.fundo :"var(--rx-bg-surface)",
                    cursor:"pointer",
                    fontFamily:"inherit",
                    textAlign:"left",
                  }}
                >
<span
                    style={{
                      display:"inline-flex",
                      alignItems:"center",
                      gap:"6px",
                      fontSize:"0.8rem",
                      fontWeight: 700,
                      color: ativo ? mod.cor :"var(--rx-text-primary)",
                    }}
                  >
<IconeModalidade formato={mod.id} size={14} color={ativo ? mod.cor :"#64748B"} />
                    {mod.rotuloCurto}
</span>
<span
                    style={{
                      padding:"2px 8px",
                      borderRadius:"999px",
                      fontSize:"0.75rem",
                      fontWeight: 800,
                      backgroundColor: mod.fundo,
                      color: mod.cor,
                      border:`1px solid ${mod.borda}`,
                    }}
                  >
                    {qtd}
</span>
</button>
              );
            })}
</div>
</div>

        {/* Barra de Filtros */}
<div
          style={{
            display:"flex",
            flexWrap:"wrap",
            gap:"10px",
            alignItems:"center",
            marginBottom:"18px",
          }}
        >
<div style={{ position:"relative", flex:"1 1 260px" }}>
<input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar colaborador, curso, setor ou aula atual..."
              aria-label="Buscar no acompanhamento de alunos"
              style={{
                width:"100%",
                padding:"9px 32px 9px 14px",
                borderRadius:"12px",
                border:"1px solid var(--rx-border-subtle)",
                backgroundColor:"var(--rx-bg-subtle)",
                color:"var(--rx-text-primary)",
                fontFamily:"inherit",
                fontSize:"0.86rem",
                boxSizing:"border-box",
              }}
            />
            {busca && (
<button
                type="button"
                onClick={() => setBusca("")}
                aria-label="Limpar busca"
                style={{
                  position:"absolute",
                  right:"8px",
                  top:"50%",
                  transform:"translateY(-50%)",
                  background:"none",
                  border:"none",
                  color:"var(--rx-text-soft)",
                  cursor:"pointer",
                  fontSize:"0.85rem",
                  fontWeight: 700,
                }}
              >
                
</button>
            )}
</div>

<select
            value={filtroCursoId}
            onChange={(e) => setFiltroCursoId(e.target.value)}
            aria-label="Filtrar por curso assistido"
            style={{
              padding:"9px 12px",
              borderRadius:"12px",
              border:"1px solid var(--rx-border-subtle)",
              backgroundColor:"var(--rx-bg-subtle)",
              color:"var(--rx-text-primary)",
              fontFamily:"inherit",
              fontSize:"0.85rem",
              fontWeight: 600,
            }}
          >
<option value="TODOS">Todos os cursos</option>
            {cursos.map((c) => (
<option key={c.id} value={c.id}>
                {c.titulo}
</option>
            ))}
</select>

<select
            value={filtroDept}
            onChange={(e) => setFiltroDept(e.target.value)}
            aria-label="Filtrar por departamento do aluno"
            style={{
              padding:"9px 12px",
              borderRadius:"12px",
              border:"1px solid var(--rx-border-subtle)",
              backgroundColor:"var(--rx-bg-subtle)",
              color:"var(--rx-text-primary)",
              fontFamily:"inherit",
              fontSize:"0.85rem",
              fontWeight: 600,
            }}
          >
<option value="TODOS">Todos os setores</option>
            {DEPARTAMENTOS.map((d) => (
<option key={d} value={d}>
                {ROTULOS_DEPARTAMENTO[d] || d}
</option>
            ))}
</select>

<select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            aria-label="Filtrar por status do estudo"
            style={{
              padding:"9px 12px",
              borderRadius:"12px",
              border:"1px solid var(--rx-border-subtle)",
              backgroundColor:"var(--rx-bg-subtle)",
              color:"var(--rx-text-primary)",
              fontFamily:"inherit",
              fontSize:"0.85rem",
              fontWeight: 600,
            }}
          >
<option value="TODOS">Todos os status</option>
<option value="ANDAMENTO">Assistindo (Em andamento)</option>
<option value="CONCLUIDOS">Concluídos</option>
</select>

<select
            value={filtroFormato}
            onChange={(e) => setFiltroFormato(e.target.value)}
            aria-label="Filtrar por formato de recurso preferido"
            style={{
              padding:"9px 12px",
              borderRadius:"12px",
              border:"1px solid var(--rx-border-subtle)",
              backgroundColor:"var(--rx-bg-subtle)",
              color:"var(--rx-text-primary)",
              fontFamily:"inherit",
              fontSize:"0.85rem",
              fontWeight: 600,
            }}
          >
<option value="TODOS">Todos os formatos preferidos</option>
            {MODALIDADES_APRENDIZAGEM.map((m) => (
<option key={m.id} value={m.id}>
                Prefere {m.rotulo}
</option>
            ))}
<option value="EM_DESCOBERTA">Em descoberta</option>
</select>

          {temFiltro && (
<button
              type="button"
              onClick={limparFiltros}
              style={{
                padding:"9px 14px",
                borderRadius:"12px",
                border:"1px solid var(--rx-border-subtle)",
                backgroundColor:"var(--rx-bg-surface)",
                color:"var(--rx-text-secondary)",
                fontFamily:"inherit",
                fontSize:"0.83rem",
                fontWeight: 700,
                cursor:"pointer",
              }}
            >
              Limpar filtros
</button>
          )}
</div>

        {/* Lista de Alunos e o que estão assistindo */}
        {carregando ? (
<div
            style={{
              padding:"28px",
              textAlign:"center",
              color:"var(--rx-text-muted)",
              fontSize:"0.9rem",
            }}
          >
            Carregando acompanhamento de alunos...
</div>
        ) : registrosFiltrados.length === 0 ? (
<div
            style={{
              padding:"28px",
              textAlign:"center",
              borderRadius:"16px",
              backgroundColor:"var(--rx-bg-subtle)",
              border:"1px dashed var(--rx-border-subtle)",
              color:"var(--rx-text-muted)",
              fontSize:"0.9rem",
            }}
          >
            {registros.length === 0
              ?"Nenhum colaborador iniciou ou se matriculou em cursos ainda."
              :"Nenhum registro encontrado para os filtros selecionados."}
</div>
        ) : (
<div
            style={{
              display:"grid",
              gridTemplateColumns:"repeat(auto-fill, minmax(340px, 1fr))",
              gap:"12px",
            }}
          >
            {registrosFiltrados.map((item) => (
<article
                key={item.id}
                style={{
                  padding:"14px 16px",
                  borderRadius:"16px",
                  backgroundColor:"var(--rx-bg-subtle)",
                  border:"1px solid var(--rx-border-subtle)",
                  display:"flex",
                  flexDirection:"column",
                  gap:"10px",
                }}
              >
<div
                  style={{
                    display:"flex",
                    alignItems:"center",
                    justifyContent:"space-between",
                    gap:"10px",
                  }}
                >
<div style={{ display:"flex", alignItems:"center", gap:"10px", minWidth: 0 }}>
<div
                      style={{
                        width:"36px",
                        height:"36px",
                        borderRadius:"50%",
                        backgroundColor:"var(--rx-primary)",
                        color:"#FFFFFF",
                        fontWeight: 800,
                        fontSize:"0.8rem",
                        display:"inline-flex",
                        alignItems:"center",
                        justifyContent:"center",
                        flexShrink: 0,
                      }}
                    >
                      {obterIniciais(item.alunoNome)}
</div>
<div style={{ minWidth: 0 }}>
<div
                        style={{
                          fontWeight: 800,
                          fontSize:"0.92rem",
                          color:"var(--rx-text-primary)",
                          whiteSpace:"nowrap",
                          overflow:"hidden",
                          textOverflow:"ellipsis",
                        }}
                        title={item.alunoNome}
                      >
                        {item.alunoNome}
</div>
<div
                        style={{
                          fontSize:"0.76rem",
                          color:"var(--rx-text-soft)",
                          whiteSpace:"nowrap",
                          overflow:"hidden",
                          textOverflow:"ellipsis",
                        }}
                        title={item.alunoEmail}
                      >
                        {item.departamentoRotulo}
                        {item.alunoCargo ?` • ${item.alunoCargo}` :""}
</div>
</div>
</div>

<span
                    style={{
                      padding:"3px 9px",
                      borderRadius:"999px",
                      fontSize:"0.72rem",
                      fontWeight: 800,
                      flexShrink: 0,
                      backgroundColor: item.concluida
                        ?"var(--rx-green-soft)"
                        :"var(--rx-blue-soft)",
                      border:`1px solid ${
                        item.concluida ?"var(--rx-green-border)" :"var(--rx-blue-border)"
                      }`,
                      color: item.concluida
                        ?"var(--rx-accent-text)"
                        :"var(--rx-blue-text)",
                    }}
                  >
                    {item.concluida ?"Concluído" :"▶ Assistindo"}
</span>
</div>

<div
                  style={{
                    padding:"10px 12px",
                    borderRadius:"12px",
                    backgroundColor:"var(--rx-bg-surface)",
                    border:"1px solid var(--rx-border-subtle)",
                  }}
                >
<div
                    style={{
                      fontSize:"0.73rem",
                      fontWeight: 700,
                      color:"var(--rx-text-soft)",
                      textTransform:"uppercase",
                      letterSpacing:"0.03em",
                      marginBottom:"2px",
                    }}
                  >
                    Curso
</div>
<div
                    style={{
                      fontSize:"0.9rem",
                      fontWeight: 800,
                      color:"var(--rx-text-primary)",
                      marginBottom:"6px",
                    }}
                  >
                    {item.cursoTitulo}
</div>
<div
                    style={{
                      fontSize:"0.8rem",
                      color:"var(--rx-text-secondary)",
                      fontWeight: 600,
                    }}
                  >
                    {item.concluida ?"" :""}
                    {item.aulaAtualRotulo}
</div>
</div>

<div
                  style={{
                    display:"flex",
                    alignItems:"center",
                    justifyContent:"space-between",
                    gap:"8px",
                    padding:"8px 11px",
                    borderRadius:"11px",
                    backgroundColor: item.metaFormato.fundo,
                    border:`1px solid ${item.metaFormato.borda}`,
                  }}
                >
<span
                    style={{
                      display:"inline-flex",
                      alignItems:"center",
                      gap:"6px",
                      fontSize:"0.78rem",
                      fontWeight: 700,
                      color: item.metaFormato.cor,
                    }}
                  >
<IconeModalidade formato={item.formatoPreferido} size={14} color={item.metaFormato.cor} />
                    {item.formatoPreferido ==="EM_DESCOBERTA"
                      ?"Formato em descoberta"
                      :`Prefere: ${item.rotuloFormato}${
                          item.percentualFormato > 0 ?` (${item.percentualFormato}%)` :""
                        }`}
</span>
<span
                    style={{
                      fontSize:"0.72rem",
                      fontWeight: 700,
                      color:"#475569",
                    }}
                  >
                    {item.estiloCognitivo}
</span>
</div>

<div>
<div
                    style={{
                      display:"flex",
                      justifyContent:"space-between",
                      alignItems:"center",
                      fontSize:"0.78rem",
                      fontWeight: 700,
                      color:"var(--rx-text-muted)",
                      marginBottom:"5px",
                    }}
                  >
<span>
                      {item.totalAulas > 0
                        ?`${item.aulasConcluidas} de ${pluralizar(
                            item.totalAulas,
"aula concluída",
"aulas concluídas"
                          )}`
                        :"Progresso no curso"}
</span>
<span style={{ color:"var(--rx-text-primary)", fontWeight: 800 }}>
                      {item.progresso}%
</span>
</div>
<div
                    style={{
                      width:"100%",
                      height:"7px",
                      borderRadius:"999px",
                      backgroundColor:"var(--rx-bg-surface)",
                      overflow:"hidden",
                    }}
                  >
<div
                      style={{
                        width:`${Math.max(item.progresso > 0 ? 5 : 0, item.progresso)}%`,
                        height:"100%",
                        borderRadius:"999px",
                        backgroundColor: item.concluida
                          ?"var(--rx-accent)"
                          :"var(--rx-primary)",
                      }}
                    />
</div>
</div>

<div
                  style={{
                    display:"flex",
                    alignItems:"center",
                    justifyContent:"space-between",
                    fontSize:"0.75rem",
                    color:"var(--rx-text-soft)",
                    paddingTop:"2px",
                  }}
                >
<span>Início: {formatarDataCurta(item.dataMatricula)}</span>
<div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                    {item.notaQuiz !== null && (
<span style={{ fontWeight: 700, color:"var(--rx-text-secondary)" }}>
                        Quiz: {item.notaQuiz}%
</span>
                    )}
<Link
                      to={`/aula?id=${item.cursoId}&preview=gestor`}
                      style={{
                        color:"var(--rx-accent-text)",
                        fontWeight: 700,
                        textDecoration:"none",
                      }}
                    >
                      Ver curso →
</Link>
</div>
</div>
</article>
            ))}
</div>
        )}
</div>
</section>
  );
}

export default AcompanhamentoAlunosSection;
