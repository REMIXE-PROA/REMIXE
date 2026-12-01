import { useMemo, useState } from "react";
import Style from "./materialTextoAula.module.css";
import {
  criarRegexBusca,
  textoContemBusca,
  dividirTextoComDestaque,
  parsearSlidesTexto,
} from "../../utils/textoAulaParser";
import { pluralizar } from "../../utils/certificadosApi";

function TextoDestacado({ texto, regexBusca }) {
  const partes = useMemo(
    () => dividirTextoComDestaque(texto, regexBusca),
    [texto, regexBusca]
  );

  return (
    <>
      {partes.map((p, idx) =>
        p.destaque ? (
          <mark key={idx} className={Style.highlight}>
            {p.texto}
          </mark>
        ) : (
          <span key={idx}>{p.texto}</span>
        )
      )}
    </>
  );
}

function BotaoCopiar({ texto, label = "📋 Copiar texto" }) {
  const [copiado, setCopiado] = useState(false);

  if (!texto) return null;

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // fallback silencioso caso navegador bloqueie clipboard
    }
  };

  return (
    <button type="button" className={Style.copyBtn} onClick={handleCopiar}>
      {copiado ? "✓ Copiado!" : label}
    </button>
  );
}

function BarraBusca({ valor, onChange, placeholder, contadorTexto }) {
  return (
    <div className={Style.searchBarRow}>
      <input
        type="search"
        className={Style.searchInput}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {contadorTexto && <span className={Style.fallbackBadge}>{contadorTexto}</span>}
      {valor && (
        <button
          type="button"
          className={Style.clearSearchBtn}
          onClick={() => onChange("")}
        >
          Limpar
        </button>
      )}
    </div>
  );
}

export function SlidesTextoFallback({ topicosSlides, conteudoTexto }) {
  const textoFonte = String(topicosSlides || "").trim();
  const slides = useMemo(() => parsearSlidesTexto(textoFonte), [textoFonte]);

  if (slides.length === 0) {
    const apoio = String(conteudoTexto || "").trim();
    if (!apoio) {
      return (
        <p style={{ marginTop: "14px", color: "var(--rx-text-soft)", fontSize: "0.95rem" }}>
          Esta aula ainda não possui arquivo de apresentação nem tópicos cadastrados.
        </p>
      );
    }
    return (
      <div className={Style.fallbackCard}>
        <div className={Style.fallbackHeader}>
          <div className={Style.fallbackTitleWrap}>
            <h3 className={Style.fallbackTitle}>Roteiro da Apresentação</h3>
            <span className={Style.fallbackBadge}>Leitura em texto</span>
          </div>
          <BotaoCopiar texto={apoio} label="📋 Copiar roteiro" />
        </div>
        <div className={Style.readingBody}>
          {apoio
            .split(/\r?\n\s*\r?\n/)
            .filter(Boolean)
            .map((p, idx) => (
              <p key={idx} className={Style.readingParagraph}>
                {p}
              </p>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className={Style.fallbackCard}>
      <div className={Style.fallbackHeader}>
        <div className={Style.fallbackTitleWrap}>
          <h3 className={Style.fallbackTitle}>Slides &amp; Tópicos da Aula</h3>
          <span className={Style.fallbackBadge}>
            {pluralizar(slides.length, "tópico", "tópicos")}
          </span>
        </div>
        <BotaoCopiar texto={textoFonte} label="📋 Copiar tópicos" />
      </div>

      <div className={Style.slidesGrid}>
        {slides.map((slide) => (
          <article key={slide.numero} className={Style.slideCard}>
            <span className={Style.slideBadge}>Slide {slide.numero}</span>
            <h4 className={Style.slideTitle}>{slide.titulo}</h4>
            {slide.itens.length > 0 && (
              <ul className={Style.slideBullets}>
                {slide.itens.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function ResumoTextoFallback({ resumoAula, conteudoTexto }) {
  const textoPrincipal = String(resumoAula || conteudoTexto || "").trim();
  if (!textoPrincipal) {
    return (
      <p style={{ marginTop: "14px", color: "var(--rx-text-soft)", fontSize: "0.95rem" }}>
        Esta aula ainda não possui resumo em PDF nem resumo em texto cadastrado.
      </p>
    );
  }

  const paragrafos = textoPrincipal
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className={Style.fallbackCard}>
      <div className={Style.fallbackHeader}>
        <div className={Style.fallbackTitleWrap}>
          <h3 className={Style.fallbackTitle}>Resumo Estruturado da Aula</h3>
          <span className={Style.fallbackBadge}>Leitura rápida</span>
        </div>
        <BotaoCopiar texto={textoPrincipal} label="📋 Copiar resumo" />
      </div>

      <div className={Style.readingBody}>
        {paragrafos.map((p, idx) => (
          <p key={idx} className={Style.readingParagraph}>
            {p}
          </p>
        ))}
      </div>
    </div>
  );
}

export function DocumentacaoTextoFallback({
  transcricaoCompleta,
  resumoAula,
  conteudoTexto,
}) {
  const [termoBusca, setTermoBusca] = useState("");
  const textoFonte = String(
    transcricaoCompleta || resumoAula || conteudoTexto || ""
  ).trim();
  const regexBusca = useMemo(() => criarRegexBusca(termoBusca), [termoBusca]);

  const paragrafos = useMemo(
    () =>
      textoFonte
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean),
    [textoFonte]
  );

  const filtrados = useMemo(() => {
    if (!regexBusca) return paragrafos;
    return paragrafos.filter((p) => textoContemBusca(p, regexBusca));
  }, [paragrafos, regexBusca]);

  if (!textoFonte) {
    return (
      <p style={{ marginTop: "14px", color: "var(--rx-text-soft)", fontSize: "0.95rem" }}>
        Esta aula ainda não possui documentação em PDF nem transcrição cadastrada.
      </p>
    );
  }

  return (
    <div className={Style.fallbackCard}>
      <div className={Style.fallbackHeader}>
        <div className={Style.fallbackTitleWrap}>
          <h3 className={Style.fallbackTitle}>Transcrição &amp; Documentação em Texto</h3>
          <span className={Style.fallbackBadge}>Conteúdo completo</span>
        </div>
        <BotaoCopiar texto={textoFonte} label="📋 Copiar texto" />
      </div>

      <BarraBusca
        valor={termoBusca}
        onChange={setTermoBusca}
        placeholder="Pesquisar termos na documentação..."
        contadorTexto={
          termoBusca.trim()
            ? pluralizar(filtrados.length, "trecho", "trechos")
            : null
        }
      />

      {filtrados.length === 0 ? (
        <div className={Style.emptySearch}>
          Nenhum trecho encontrado para &ldquo;{termoBusca.trim()}&rdquo;.
        </div>
      ) : (
        <div className={Style.readingBody}>
          {filtrados.map((p, idx) => (
            <p key={idx} className={Style.readingParagraph}>
              <TextoDestacado texto={p} regexBusca={regexBusca} />
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
