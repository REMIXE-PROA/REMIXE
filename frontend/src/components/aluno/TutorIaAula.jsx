import { useState, useEffect, useRef, Fragment } from "react";
import Style from "./tutorIaAula.module.css";

const SUGESTOES_RAPIDAS = [
  "Faça uma revisão rápida para eu fixar",
  "Resuma esta aula em 3 pontos simples",
  "Dê um exemplo prático do dia a dia",
  "Qual erro comum devo evitar nesse tema?",
];

function renderizarInline(texto) {
  if (!texto) return null;
  const padrao = /(`[^`\n]+`|\*\*[^\n]+?\*\*|__[^\n]+?__|\*[^*\n]+?\*)/g;
  const partes = String(texto).split(padrao);

  return partes.map((parte, idx) => {
    if (!parte) return null;
    if (parte.startsWith("`") && parte.endsWith("`") && parte.length >= 2) {
      return (
        <code key={idx} className={Style.inlineCode}>
          {parte.slice(1, -1)}
        </code>
      );
    }
    if (
      ((parte.startsWith("**") && parte.endsWith("**")) ||
        (parte.startsWith("__") && parte.endsWith("__"))) &&
      parte.length > 4
    ) {
      return <strong key={idx}>{renderizarInline(parte.slice(2, -2))}</strong>;
    }
    if (parte.startsWith("*") && parte.endsWith("*") && parte.length > 2) {
      return <em key={idx}>{renderizarInline(parte.slice(1, -1))}</em>;
    }
    return <Fragment key={idx}>{parte}</Fragment>;
  });
}

function renderizarSegmentoTexto(bloco, prefixoKey) {
  const linhas = bloco.split("\n");
  const elementos = [];
  let i = 0;

  while (i < linhas.length) {
    const linha = linhas[i].trim();
    if (!linha) {
      i += 1;
      continue;
    }

    const matchHeading = /^#{1,4}\s+(.+)$/.exec(linha);
    if (matchHeading) {
      elementos.push(
        <h4 key={`${prefixoKey}_h_${i}`} className={Style.mdHeading}>
          {renderizarInline(matchHeading[1])}
        </h4>
      );
      i += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(linha)) {
      const itens = [];
      while (i < linhas.length && /^[-*•]\s+/.test(linhas[i].trim())) {
        itens.push(linhas[i].trim().replace(/^[-*•]\s+/, ""));
        i += 1;
      }
      elementos.push(
        <ul key={`${prefixoKey}_ul_${i}`} className={Style.mdList}>
          {itens.map((item, j) => (
            <li key={j}>{renderizarInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(linha)) {
      const itens = [];
      while (i < linhas.length && /^\d+[.)]\s+/.test(linhas[i].trim())) {
        itens.push(linhas[i].trim().replace(/^\d+[.)]\s+/, ""));
        i += 1;
      }
      elementos.push(
        <ol key={`${prefixoKey}_ol_${i}`} className={Style.mdOrderedList}>
          {itens.map((item, j) => (
            <li key={j}>{renderizarInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const linhasParagrafo = [];
    while (
      i < linhas.length &&
      linhas[i].trim() !== "" &&
      !/^#{1,4}\s+/.test(linhas[i].trim()) &&
      !/^[-*•]\s+/.test(linhas[i].trim()) &&
      !/^\d+[.)]\s+/.test(linhas[i].trim())
    ) {
      linhasParagrafo.push(linhas[i].trim());
      i += 1;
    }

    elementos.push(
      <p key={`${prefixoKey}_p_${i}`} className={Style.mdParagraph}>
        {linhasParagrafo.map((ln, idxLn) => (
          <Fragment key={idxLn}>
            {idxLn > 0 && <br />}
            {renderizarInline(ln)}
          </Fragment>
        ))}
      </p>
    );
  }

  return elementos;
}

function MensagemTutorFormatada({ texto }) {
  const normalizado = String(texto || "").replace(/\r\n/g, "\n");
  const partesCodigo = normalizado.split(/(```[^\n]*\n[\s\S]*?```)/g);

  return (
    <>
      {partesCodigo.map((parte, idx) => {
        if (!parte) return null;

        if (parte.startsWith("```") && parte.endsWith("```")) {
          const semFechamento = parte.slice(3, -3);
          const primeiraQuebra = semFechamento.indexOf("\n");
          const lang =
            primeiraQuebra >= 0
              ? semFechamento.slice(0, primeiraQuebra).trim().toLowerCase()
              : "";
          const codigo =
            primeiraQuebra >= 0
              ? semFechamento.slice(primeiraQuebra + 1).replace(/\n$/, "")
              : semFechamento;

          return (
            <div key={`code_${idx}`} className={Style.codeWrapper}>
              {lang && lang !== "text" && lang !== "plaintext" && (
                <span className={Style.codeLang}>{lang}</span>
              )}
              <pre className={Style.codeBlock}>
                <code>{codigo}</code>
              </pre>
            </div>
          );
        }

        return renderizarSegmentoTexto(parte, `seg_${idx}`);
      })}
    </>
  );
}

function TutorIaAula({
  cursoId,
  recursoId,
  tituloAula,
  urlBackend,
  mensagens,
  onAlterarMensagens,
  aoRevisarConteudo,
}) {
  const [mensagensInternas, setMensagensInternas] = useState([]);
  const [pergunta, setPergunta] = useState("");
  const [carregando, setCarregando] = useState(false);

  const montadoRef = useRef(true);
  const messagesBoxRef = useRef(null);
  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  const controlado =
    Array.isArray(mensagens) && typeof onAlterarMensagens === "function";
  const listaMensagens = controlado ? mensagens : mensagensInternas;
  const atualizarMensagens = controlado
    ? onAlterarMensagens
    : setMensagensInternas;

  useEffect(() => {
    const box = messagesBoxRef.current;
    if (!box) return;
    box.scrollTo({
      top: box.scrollHeight,
      behavior: "smooth",
    });
  }, [listaMensagens.length, carregando]);

  const limparConversa = () => {
    if (carregando) return;
    atualizarMensagens([]);
    setPergunta("");
  };

  const enviarPergunta = async (textoCustom = null) => {
    const texto = (textoCustom ?? pergunta).trim();
    if (!texto || carregando) return;

    const historicoRecente = listaMensagens.slice(-6);
    atualizarMensagens((prev) => [...prev, { papel: "user", texto }]);
    if (!textoCustom) setPergunta("");
    setCarregando(true);

    try {
      const resp = await fetch(`${urlBackend}/tutor/perguntar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cursoId: cursoId || null,
          recursoId: recursoId || null,
          pergunta: texto,
          historico: historicoRecente,
        }),
      });

      const dados = await resp.json().catch(() => ({}));
      const textoResposta =
        dados?.resposta ||
        "Não consegui responder agora. Tente novamente em instantes.";

      atualizarMensagens((prev) => [
        ...prev,
        { papel: "tutor", texto: textoResposta },
      ]);

      if (resp.ok && dados?.resposta && typeof aoRevisarConteudo === "function") {
        aoRevisarConteudo();
      }
    } catch (err) {
      console.error("Erro ao consultar Tutor IA:", err);
      atualizarMensagens((prev) => [
        ...prev,
        {
          papel: "tutor",
          texto: "Não foi possível conectar ao Tutor IA no momento. Verifique sua conexão e tente novamente.",
        },
      ]);
    } finally {
      if (montadoRef.current) {
        setCarregando(false);
      }
    }
  };

  return (
    <section className={Style.tutorCard} aria-label="Chat de IA da aula">
      <div className={Style.tutorHeader}>
        <div>
          <div className={Style.tutorTitleRow}>
            <span className={Style.tutorBadge}>TUTOR IA</span>
            <h3 className={Style.tutorTitle}>
              Tire suas dúvidas sobre esta aula
            </h3>
          </div>
          <p className={Style.tutorSub}>
            Converse com a IA treinada no conteúdo de &ldquo;{tituloAula || "esta aula"}&rdquo; para fixar os conceitos antes do quiz.
          </p>
        </div>

        {listaMensagens.length > 0 && (
          <button
            type="button"
            className={Style.clearBtn}
            onClick={limparConversa}
            disabled={carregando}
            title="Zerar a conversa desta aula e começar um novo assunto"
          >
            Limpar conversa
          </button>
        )}
      </div>

      <div className={Style.tutorBody}>
        <div className={Style.quickPrompts}>
          {SUGESTOES_RAPIDAS.map((sug) => (
            <button
              key={sug}
              type="button"
              className={Style.promptChip}
              onClick={() => enviarPergunta(sug)}
              disabled={carregando}
            >
              {sug}
            </button>
          ))}
        </div>

        <div ref={messagesBoxRef} className={Style.messagesBox}>
          {listaMensagens.length === 0 && !carregando ? (
            <div className={Style.emptyChatTip}>
              Escolha uma das perguntas rápidas acima ou digite sua dúvida abaixo.
            </div>
          ) : (
            <>
              {listaMensagens.map((m, idx) => (
                <div
                  key={idx}
                  className={m.papel === "user" ? Style.msgUser : Style.msgTutor}
                >
                  {m.papel === "user" ? (
                    m.texto
                  ) : (
                    <MensagemTutorFormatada texto={m.texto} />
                  )}
                </div>
              ))}
              {carregando && (
                <div className={`${Style.msgTutor} ${Style.msgTyping}`}>
                  Tutor IA está elaborando a resposta...
                </div>
              )}
            </>
          )}
        </div>

        <form
          className={Style.inputRow}
          onSubmit={(e) => {
            e.preventDefault();
            enviarPergunta();
          }}
        >
          <input
            type="text"
            className={Style.questionInput}
            placeholder="Escreva sua dúvida sobre esta aula..."
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            disabled={carregando}
          />
          <button
            type="submit"
            className={Style.sendBtn}
            disabled={carregando || !pergunta.trim()}
          >
            {carregando ? "Pensando..." : "Enviar"}
          </button>
        </form>
      </div>
    </section>
  );
}

export default TutorIaAula;
