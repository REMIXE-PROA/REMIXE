import { useState, useEffect, useCallback, useRef } from "react";
import Style from "./css/accessibilityWidget.module.css";

const CHAVE_STORAGE = "remixe_a11y_prefs";

const PREFS_PADRAO = {
  perfilAtivo: "",
  escalaFonte: 100, // 90 | 100 | 115 | 130 | 145
  alturaLinha: "normal", // normal | 1.6 | 2.0
  espacamentoLetras: "normal", // normal | medium | wide
  alinhamentoTexto: "normal", // normal | left | center
  dislexia: false,
  textoNegrito: false,
  destacarLinks: false,
  destacarTitulos: false,
  focoTeclado: false,
  reguaLeitura: false,
  mascaraLeitura: false,
  lupaTexto: false,
  ocultarImagens: false,
  silenciarMidia: false,
  reduzirMovimento: false,
  cursorAmpliado: "none", // none | dark | light
  filtroVisual: "none", // none | high-contrast | inverted | warm-sepia | low-saturation | monochrome | deuteranopia | protanopia | tritanopia
  leitorAoClicar: false,
  leitorAoPassarMouse: false,
  velocidadeVoz: 1.0,
};

function carregarPrefsIniciais() {
  try {
    const salvo = localStorage.getItem(CHAVE_STORAGE);
    if (!salvo) return PREFS_PADRAO;
    const json = JSON.parse(salvo);
    return {
      ...PREFS_PADRAO,
      ...json,
      cursorAmpliado:
        json.cursorAmpliado === true
          ? "dark"
          : json.cursorAmpliado === false
          ? "none"
          : json.cursorAmpliado || "none",
    };
  } catch {
    return PREFS_PADRAO;
  }
}

export default function AccessibilityWidget() {
  const [aberto, setAberto] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState("perfis"); // perfis | texto | foco | estrutura
  const [prefs, setPrefs] = useState(carregarPrefsIniciais);
  const [posYRegua, setPosYRegua] = useState(240);
  const [lendoAgora, setLendoAgora] = useState(false);
  const [tooltipLupa, setTooltipLupa] = useState({
    visivel: false,
    texto: "",
    x: 0,
    y: 0,
  });
  const [titulosPagina, setTitulosPagina] = useState([]);
  const timerHoverRef = useRef(null);

  const temPersonalizacaoAtiva =
    prefs.escalaFonte !== 100 ||
    prefs.alturaLinha !== "normal" ||
    prefs.espacamentoLetras !== "normal" ||
    prefs.alinhamentoTexto !== "normal" ||
    prefs.dislexia ||
    prefs.textoNegrito ||
    prefs.destacarLinks ||
    prefs.destacarTitulos ||
    prefs.focoTeclado ||
    prefs.reguaLeitura ||
    prefs.mascaraLeitura ||
    prefs.lupaTexto ||
    prefs.ocultarImagens ||
    prefs.silenciarMidia ||
    prefs.reduzirMovimento ||
    prefs.cursorAmpliado !== "none" ||
    prefs.filtroVisual !== "none" ||
    prefs.leitorAoClicar ||
    prefs.leitorAoPassarMouse;

  // Aplica os atributos globais no <html> e salva no localStorage
  useEffect(() => {
    const html = document.documentElement;
    html.style.fontSize = `${prefs.escalaFonte}%`;
    html.setAttribute("data-rx-a11y-dislexia", String(prefs.dislexia));
    html.setAttribute("data-rx-a11y-bold", String(prefs.textoNegrito));
    html.setAttribute("data-rx-a11y-line-height", prefs.alturaLinha);
    html.setAttribute("data-rx-a11y-letter-spacing", prefs.espacamentoLetras);
    html.setAttribute("data-rx-a11y-text-align", prefs.alinhamentoTexto);
    html.setAttribute("data-rx-a11y-links", String(prefs.destacarLinks));
    html.setAttribute("data-rx-a11y-headings", String(prefs.destacarTitulos));
    html.setAttribute("data-rx-a11y-focus-ring", String(prefs.focoTeclado));
    html.setAttribute("data-rx-a11y-hide-images", String(prefs.ocultarImagens));
    html.setAttribute(
      "data-rx-a11y-reduced-motion",
      String(prefs.reduzirMovimento)
    );
    html.setAttribute("data-rx-a11y-cursor", prefs.cursorAmpliado);
    html.setAttribute("data-rx-a11y-filter", prefs.filtroVisual);

    try {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify(prefs));
    } catch {
      // ignora erro de quota
    }
  }, [prefs]);

  // Silencia vídeos e áudios caso a opção esteja ativa
  useEffect(() => {
    if (!prefs.silenciarMidia) return;
    const silenciarTodos = () => {
      document.querySelectorAll("video, audio").forEach((midia) => {
        midia.muted = true;
      });
    };
    silenciarTodos();
    const id = setInterval(silenciarTodos, 1500);
    return () => clearInterval(id);
  }, [prefs.silenciarMidia]);

  // Atalho de teclado Alt + A para abrir/fechar a central
  useEffect(() => {
    const aoTeclar = (e) => {
      if (e.altKey && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        setAberto((v) => !v);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  // Movimento do mouse para Régua de Foco e Máscara de Leitura (Spotlight)
  useEffect(() => {
    if (!prefs.reguaLeitura && !prefs.mascaraLeitura) return;
    const aoMoverMouse = (e) => {
      setPosYRegua(e.clientY);
    };
    window.addEventListener("mousemove", aoMoverMouse, { passive: true });
    return () => window.removeEventListener("mousemove", aoMoverMouse);
  }, [prefs.reguaLeitura, prefs.mascaraLeitura]);

  // Lupa de Texto Flutuante ao passar o mouse
  useEffect(() => {
    if (!prefs.lupaTexto) return;

    const aoMover = (e) => {
      const alvo = e.target;
      if (!alvo || alvo.closest?.("#rx-a11y-panel")) {
        setTooltipLupa((a) => (a.visivel ? { ...a, visivel: false } : a));
        return;
      }
      const tag = (alvo.tagName || "").toLowerCase();
      if (
        ["p", "span", "a", "button", "h1", "h2", "h3", "h4", "li", "label"].includes(
          tag
        )
      ) {
        const texto = (
          alvo.innerText ||
          alvo.getAttribute?.("aria-label") ||
          ""
        )
          .trim()
          .replace(/\s+/g, " ");
        if (texto.length >= 3 && texto.length <= 240) {
          setTooltipLupa({
            visivel: true,
            texto,
            x: Math.min(e.clientX + 16, window.innerWidth - 340),
            y: Math.max(e.clientY - 56, 14),
          });
          return;
        }
      }
      setTooltipLupa((a) => (a.visivel ? { ...a, visivel: false } : a));
    };

    window.addEventListener("mousemove", aoMover, { passive: true });
    return () => window.removeEventListener("mousemove", aoMover);
  }, [prefs.lupaTexto]);

  const atualizarMapaTitulos = useCallback(() => {
    if (typeof document === "undefined") return;
    const coletados = Array.from(
      document.querySelectorAll("#root h1, #root h2, #root h3")
    )
      .filter((el) => !el.closest("#rx-a11y-panel"))
      .map((el, idx) => ({
        id: idx,
        nivel: el.tagName.toUpperCase(),
        texto: (el.innerText || "").trim(),
        elemento: el,
      }))
      .filter((item) => item.texto.length > 1);
    setTitulosPagina(coletados);
  }, []);

  const pararLeitura = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setLendoAgora(false);
  }, []);

  const falarTexto = useCallback(
    (textoBruto) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      const texto = String(textoBruto || "")
        .replace(/\s+/g, " ")
        .trim();
      if (!texto) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(texto);
      utterance.lang = "pt-BR";
      utterance.rate = prefs.velocidadeVoz || 1.0;
      utterance.onstart = () => setLendoAgora(true);
      utterance.onend = () => setLendoAgora(false);
      utterance.onerror = () => setLendoAgora(false);
      window.speechSynthesis.speak(utterance);
    },
    [prefs.velocidadeVoz]
  );

  // Modo "Ler ao Clicar ou Selecionar"
  useEffect(() => {
    if (!prefs.leitorAoClicar) return;

    const aoSelecionarOuClicar = (e) => {
      const painel = document.getElementById("rx-a11y-panel");
      if (painel && painel.contains(e.target)) return;

      const selecao = window.getSelection?.()?.toString()?.trim();
      if (selecao && selecao.length > 1) {
        falarTexto(selecao);
        return;
      }

      const alvo = e.target?.closest?.(
        "p, h1, h2, h3, h4, li, button, a, label, span"
      );
      if (alvo) {
        const texto =
          alvo.getAttribute("aria-label") || alvo.innerText || alvo.textContent;
        if (texto && texto.trim().length > 1) {
          falarTexto(texto.trim().slice(0, 420));
        }
      }
    };

    document.addEventListener("mouseup", aoSelecionarOuClicar);
    return () => document.removeEventListener("mouseup", aoSelecionarOuClicar);
  }, [prefs.leitorAoClicar, falarTexto]);

  // Modo "Ler ao Passar o Mouse (Hover Speech)"
  useEffect(() => {
    if (!prefs.leitorAoPassarMouse) return;

    const aoEntrarElemento = (e) => {
      const alvo = e.target?.closest?.("h1, h2, h3, h4, button, a, p, li");
      if (!alvo || alvo.closest?.("#rx-a11y-panel")) return;
      if (timerHoverRef.current) clearTimeout(timerHoverRef.current);
      timerHoverRef.current = setTimeout(() => {
        const texto =
          alvo.getAttribute("aria-label") || alvo.innerText || alvo.textContent;
        if (texto && texto.trim().length > 2) {
          falarTexto(texto.trim().slice(0, 260));
        }
      }, 420);
    };

    document.addEventListener("mouseover", aoEntrarElemento);
    return () => {
      if (timerHoverRef.current) clearTimeout(timerHoverRef.current);
      document.removeEventListener("mouseover", aoEntrarElemento);
    };
  }, [prefs.leitorAoPassarMouse, falarTexto]);

  const lerPaginaAtual = () => {
    if (typeof document === "undefined") return;
    const principal = document.querySelector("main") || document.body;
    const titulosEParagrafos = Array.from(
      principal.querySelectorAll("h1, h2, h3, p")
    )
      .filter((el) => !el.closest("#rx-a11y-panel"))
      .map((el) => (el.innerText || "").trim())
      .filter((t) => t.length > 3)
      .slice(0, 12)
      .join(". ");

    falarTexto(titulosEParagrafos || document.title);
  };

  const abrirVLibras = () => {
    const btnVlibras = document.querySelector("[vw-access-button]");
    if (btnVlibras) {
      btnVlibras.click();
    }
  };

  const atualizarPref = (chave, valor) => {
    setPrefs((atual) => ({ ...atual, perfilAtivo: "", [chave]: valor }));
  };

  const aplicarPerfil = (idPerfil) => {
    if (prefs.perfilAtivo === idPerfil) {
      restaurarPadrao();
      return;
    }

    const base = { ...PREFS_PADRAO, perfilAtivo: idPerfil };
    if (idPerfil === "tdah") {
      setPrefs({
        ...base,
        mascaraLeitura: true,
        reduzirMovimento: true,
        destacarTitulos: true,
      });
    } else if (idPerfil === "dislexia") {
      setPrefs({
        ...base,
        dislexia: true,
        alturaLinha: "1.6",
        espacamentoLetras: "medium",
        alinhamentoTexto: "left",
        reguaLeitura: true,
      });
    } else if (idPerfil === "baixa-visao") {
      setPrefs({
        ...base,
        escalaFonte: 130,
        textoNegrito: true,
        destacarLinks: true,
        focoTeclado: true,
        cursorAmpliado: "dark",
        lupaTexto: true,
      });
    } else if (idPerfil === "auditivo-voz") {
      setPrefs({
        ...base,
        leitorAoClicar: true,
        leitorAoPassarMouse: true,
        destacarLinks: true,
      });
    } else if (idPerfil === "fotossensivel") {
      setPrefs({
        ...base,
        reduzirMovimento: true,
        filtroVisual: "low-saturation",
        silenciarMidia: true,
      });
    }
  };

  const restaurarPadrao = () => {
    pararLeitura();
    setPrefs(PREFS_PADRAO);
  };

  const irParaElemento = (item) => {
    if (!item?.elemento) return;
    item.elemento.scrollIntoView({ behavior: "smooth", block: "center" });
    item.elemento.setAttribute("tabindex", "-1");
    item.elemento.focus({ preventScroll: true });
    if (prefs.leitorAoClicar || prefs.leitorAoPassarMouse) {
      falarTexto(item.texto);
    }
  };

  return (
    <>
      {/* Régua de Foco Horizontal */}
      {prefs.reguaLeitura && (
        <div
          className={Style.readingRuler}
          style={{ top: `${Math.max(0, posYRegua - 22)}px` }}
          aria-hidden="true"
        />
      )}

      {/* Máscara de Leitura Spotlight (TDAH) */}
      {prefs.mascaraLeitura && (
        <>
          <div
            className={Style.spotlightMaskTop}
            style={{ height: `${Math.max(0, posYRegua - 70)}px` }}
            aria-hidden="true"
          />
          <div
            className={Style.spotlightMaskBottom}
            style={{ top: `${Math.max(0, posYRegua + 70)}px` }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Lupa de Texto Flutuante */}
      {prefs.lupaTexto && tooltipLupa.visivel && (
        <div
          className={Style.magnifierTooltip}
          style={{
            left: `${tooltipLupa.x}px`,
            top: `${tooltipLupa.y}px`,
          }}
          aria-hidden="true"
        >
          {tooltipLupa.texto}
        </div>
      )}

      {/* Botão Flutuante na Doca Direita */}
      <button
        type="button"
        data-rx-a11y-ignore="true"
        className={`${Style.floatingTrigger} ${
          aberto || temPersonalizacaoAtiva ? Style.floatingTriggerActive : ""
        }`}
        onClick={() => setAberto((v) => !v)}
        aria-label="Abrir central de acessibilidade (Alt + A)"
        aria-expanded={aberto}
        title="Central de Acessibilidade REMIXE (Alt + A)"
      >
        {temPersonalizacaoAtiva && <span className={Style.activeDot} />}
        <svg
          data-rx-a11y-keep="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="4.5" r="2" />
          <path d="M5 8.5h14" />
          <path d="M12 8.5v5" />
          <path d="m8.5 20 3.5-6.5 3.5 6.5" />
        </svg>
      </button>

      {aberto && (
        <aside
          id="rx-a11y-panel"
          className={Style.panel}
          aria-label="Central de Acessibilidade"
        >
          <div className={Style.panelHeader}>
            <div className={Style.titleGroup}>
              <h2 className={Style.panelTitle}>Acessibilidade REMIXE</h2>
              <p className={Style.panelSub}>
                Suíte Multimodal WCAG 2.2 • Atalho Alt + A
              </p>
            </div>
            <button
              type="button"
              data-rx-a11y-ignore="true"
              className={Style.closeBtn}
              onClick={() => setAberto(false)}
              aria-label="Fechar painel de acessibilidade"
            >
              ✕
            </button>
          </div>

          {/* Barra de Abas Rápidas */}
          <div className={Style.tabsBar} role="tablist">
            {[
              { id: "perfis", rotulo: "Perfis & Voz" },
              { id: "texto", rotulo: "Texto" },
              { id: "foco", rotulo: "Foco & Cor" },
              { id: "estrutura", rotulo: "Mapa" },
            ].map((aba) => (
              <button
                key={aba.id}
                type="button"
                role="tab"
                aria-selected={abaAtiva === aba.id}
                data-rx-a11y-ignore="true"
                className={`${Style.tabBtn} ${
                  abaAtiva === aba.id ? Style.tabBtnActive : ""
                }`}
                onClick={() => {
                  setAbaAtiva(aba.id);
                  if (aba.id === "estrutura") {
                    atualizarMapaTitulos();
                  }
                }}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>

          {/* ABA 1: PERFIS INTELIGENTES + VOZ + INTEGRAÇÕES */}
          {abaAtiva === "perfis" && (
            <>
              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Perfis Inteligentes (1 Clique)
                </span>
                <div className={Style.profilesList}>
                  {[
                    {
                      id: "tdah",
                      titulo: "🧠 Foco & TDAH",
                      desc: "Máscara spotlight, pausa animações e destaca seções",
                    },
                    {
                      id: "dislexia",
                      titulo: "📖 Leitura & Dislexia",
                      desc: "Fonte Lexend, espaçamento amplo e régua de leitura",
                    },
                    {
                      id: "baixa-visao",
                      titulo: "👁️ Baixa Visão",
                      desc: "Texto 130%, negrito, lupa flutuante e cursor grande",
                    },
                    {
                      id: "auditivo-voz",
                      titulo: "🎧 Navegação por Voz",
                      desc: "Narra textos ao clicar ou passar o mouse na tela",
                    },
                    {
                      id: "fotossensivel",
                      titulo: "🛡️ Fotossensibilidade",
                      desc: "Suaviza cores, silencia mídia e bloqueia animações",
                    },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.profileCard} ${
                        prefs.perfilAtivo === p.id ? Style.profileCardOn : ""
                      }`}
                      onClick={() => aplicarPerfil(p.id)}
                    >
                      <div className={Style.profileText}>
                        <span className={Style.profileTitle}>{p.titulo}</span>
                        <span className={Style.profileDesc}>{p.desc}</span>
                      </div>
                      <span className={Style.profileBadge}>
                        {prefs.perfilAtivo === p.id ? "ATIVO" : "ATIVAR"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Leitor de Voz (pt-BR) &amp; Tradutores
                </span>
                <div className={Style.voiceCard}>
                  <div className={Style.voiceBtnsRow}>
                    <button
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        lendoAgora ? Style.actionBtnActive : ""
                      }`}
                      onClick={lendoAgora ? pararLeitura : lerPaginaAtual}
                    >
                      {lendoAgora ? "⏹ Parar Voz" : "🔊 Ouvir Página"}
                    </button>
                    <button
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.leitorAoClicar ? Style.actionBtnActive : ""
                      }`}
                      onClick={() =>
                        atualizarPref("leitorAoClicar", !prefs.leitorAoClicar)
                      }
                    >
                      {prefs.leitorAoClicar ? "✓ Ler ao Clicar" : "Ler ao Clicar"}
                    </button>
                  </div>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.actionBtn} ${
                      prefs.leitorAoPassarMouse ? Style.actionBtnActive : ""
                    }`}
                    onClick={() =>
                      atualizarPref(
                        "leitorAoPassarMouse",
                        !prefs.leitorAoPassarMouse
                      )
                    }
                  >
                    {prefs.leitorAoPassarMouse
                      ? "✓ Ler ao Passar o Mouse (Ativo)"
                      : "🖱️ Ler ao Passar o Mouse"}
                  </button>

                  <div className={Style.speedRow}>
                    <span className={Style.speedLabel}>Velocidade da Voz:</span>
                    {[0.8, 1.0, 1.25, 1.5].map((vel) => (
                      <button
                        key={vel}
                        type="button"
                        data-rx-a11y-ignore="true"
                        className={`${Style.speedBtn} ${
                          prefs.velocidadeVoz === vel ? Style.speedBtnActive : ""
                        }`}
                        onClick={() => atualizarPref("velocidadeVoz", vel)}
                      >
                        {vel}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={Style.actionBtn}
                    onClick={abrirVLibras}
                  >
                    🤟 Abrir Tradutor Libras 3D (VLibras)
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ABA 2: TIPOGRAFIA, ESCALA E ESPAÇAMENTO */}
          {abaAtiva === "texto" && (
            <>
              <div className={Style.section}>
                <span className={Style.sectionLabel}>Tamanho da Fonte</span>
                <div className={Style.fiveColsRow}>
                  {[90, 100, 115, 130, 145].map((val) => (
                    <button
                      key={val}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.escalaFonte === val ? Style.actionBtnActive : ""
                      }`}
                      onClick={() => atualizarPref("escalaFonte", val)}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Altura de Linha (Espaço Vertical)
                </span>
                <div className={Style.fontRow}>
                  {[
                    { id: "normal", rotulo: "Padrão" },
                    { id: "1.6", rotulo: "1.6x (Médio)" },
                    { id: "2.0", rotulo: "2.0x (Amplo)" },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.alturaLinha === op.id ? Style.actionBtnActive : ""
                      }`}
                      onClick={() => atualizarPref("alturaLinha", op.id)}
                    >
                      {op.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Espaçamento entre Letras e Palavras
                </span>
                <div className={Style.fontRow}>
                  {[
                    { id: "normal", rotulo: "Padrão" },
                    { id: "medium", rotulo: "Médio" },
                    { id: "wide", rotulo: "Ampliado" },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.espacamentoLetras === op.id
                          ? Style.actionBtnActive
                          : ""
                      }`}
                      onClick={() => atualizarPref("espacamentoLetras", op.id)}
                    >
                      {op.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>Alinhamento do Texto</span>
                <div className={Style.fontRow}>
                  {[
                    { id: "normal", rotulo: "Padrão" },
                    { id: "left", rotulo: "⬅ Esquerda" },
                    { id: "center", rotulo: "↔ Centro" },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.alinhamentoTexto === op.id
                          ? Style.actionBtnActive
                          : ""
                      }`}
                      onClick={() => atualizarPref("alinhamentoTexto", op.id)}
                    >
                      {op.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>Legibilidade</span>
                <div className={Style.togglesGrid}>
                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.dislexia ? Style.toggleCardOn : ""
                    }`}
                    onClick={() => atualizarPref("dislexia", !prefs.dislexia)}
                  >
                    <span>Fonte Dislexia (Lexend)</span>
                    <span>{prefs.dislexia ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.textoNegrito ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("textoNegrito", !prefs.textoNegrito)
                    }
                  >
                    <span>Negrito Reforçado</span>
                    <span>{prefs.textoNegrito ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.lupaTexto ? Style.toggleCardOn : ""
                    }`}
                    onClick={() => atualizarPref("lupaTexto", !prefs.lupaTexto)}
                    style={{ gridColumn: "span 2" }}
                  >
                    <span>🔍 Lupa Flutuante ao Passar o Mouse</span>
                    <span>{prefs.lupaTexto ? "ON" : "OFF"}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ABA 3: FOCO COGNITIVO, CURSOR E FILTROS DE COR/DALTONISMO */}
          {abaAtiva === "foco" && (
            <>
              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Guias de Foco &amp; Redução de Distrações
                </span>
                <div className={Style.togglesGrid}>
                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.reguaLeitura ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("reguaLeitura", !prefs.reguaLeitura)
                    }
                  >
                    <span>Régua de Leitura</span>
                    <span>{prefs.reguaLeitura ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.mascaraLeitura ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("mascaraLeitura", !prefs.mascaraLeitura)
                    }
                  >
                    <span>Máscara Spotlight</span>
                    <span>{prefs.mascaraLeitura ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.destacarLinks ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("destacarLinks", !prefs.destacarLinks)
                    }
                  >
                    <span>Destacar Links</span>
                    <span>{prefs.destacarLinks ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.destacarTitulos ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("destacarTitulos", !prefs.destacarTitulos)
                    }
                  >
                    <span>Destacar Títulos</span>
                    <span>{prefs.destacarTitulos ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.focoTeclado ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("focoTeclado", !prefs.focoTeclado)
                    }
                  >
                    <span>Foco Teclado (Tab)</span>
                    <span>{prefs.focoTeclado ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.ocultarImagens ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("ocultarImagens", !prefs.ocultarImagens)
                    }
                  >
                    <span>Ocultar Imagens</span>
                    <span>{prefs.ocultarImagens ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.silenciarMidia ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("silenciarMidia", !prefs.silenciarMidia)
                    }
                  >
                    <span>Silenciar Sons</span>
                    <span>{prefs.silenciarMidia ? "ON" : "OFF"}</span>
                  </button>

                  <button
                    type="button"
                    data-rx-a11y-ignore="true"
                    className={`${Style.toggleCard} ${
                      prefs.reduzirMovimento ? Style.toggleCardOn : ""
                    }`}
                    onClick={() =>
                      atualizarPref("reduzirMovimento", !prefs.reduzirMovimento)
                    }
                  >
                    <span>Pausar Animações</span>
                    <span>{prefs.reduzirMovimento ? "ON" : "OFF"}</span>
                  </button>
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>Cursor Ampliado</span>
                <div className={Style.fontRow}>
                  {[
                    { id: "none", rotulo: "Padrão" },
                    { id: "dark", rotulo: "⬛ Escuro Grande" },
                    { id: "light", rotulo: "⬜ Claro Grande" },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.cursorAmpliado === c.id
                          ? Style.actionBtnActive
                          : ""
                      }`}
                      onClick={() => atualizarPref("cursorAmpliado", c.id)}
                    >
                      {c.rotulo}
                    </button>
                  ))}
                </div>
              </div>

              <div className={Style.section}>
                <span className={Style.sectionLabel}>
                  Contraste, Luz Azul &amp; Daltonismo
                </span>
                <div className={Style.filterGrid}>
                  {[
                    { id: "none", rotulo: "Cores Padrão" },
                    { id: "high-contrast", rotulo: "Alto Contraste" },
                    { id: "inverted", rotulo: "Invertido" },
                    { id: "warm-sepia", rotulo: "Filtro Luz Azul" },
                    { id: "low-saturation", rotulo: "Baixa Saturação" },
                    { id: "monochrome", rotulo: "Monocromático" },
                    { id: "deuteranopia", rotulo: "Deuteranopia" },
                    { id: "protanopia", rotulo: "Protanopia" },
                    { id: "tritanopia", rotulo: "Tritanopia" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={`${Style.actionBtn} ${
                        prefs.filtroVisual === f.id ? Style.actionBtnActive : ""
                      }`}
                      onClick={() => atualizarPref("filtroVisual", f.id)}
                    >
                      {f.rotulo}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ABA 4: MAPA DE ESTRUTURA DA PÁGINA (NAVEGAÇÃO RÁPIDA POR TÍTULOS) */}
          {abaAtiva === "estrutura" && (
            <div className={Style.section}>
              <span className={Style.sectionLabel}>
                Sumário Rápido de Seções da Página ({titulosPagina.length})
              </span>
              {titulosPagina.length === 0 ? (
                <p className={Style.emptyStructure}>
                  Nenhum título de seção encontrado nesta tela.
                </p>
              ) : (
                <div className={Style.structureList}>
                  {titulosPagina.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-rx-a11y-ignore="true"
                      className={Style.structureItem}
                      onClick={() => irParaElemento(item)}
                    >
                      <span className={Style.structureTag}>{item.nivel}</span>
                      <span className={Style.structureText}>{item.texto}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={Style.footerRow}>
            <button
              type="button"
              data-rx-a11y-ignore="true"
              className={Style.resetBtn}
              onClick={restaurarPadrao}
            >
              Restaurar configurações padrão
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
