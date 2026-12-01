export const CHAVE_TEMA = "remixe_theme";
export const EVENTO_TEMA = "remixe-theme-changed";

export function lerTemaSalvo() {
  if (typeof window === "undefined") return "light";
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    if (salvo === "dark" || salvo === "light") {
      return salvo;
    }
  } catch {
    // fallback silencioso caso localStorage esteja indisponível
  }
  return "light";
}

export function obterTemaAtual() {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.theme;
    if (attr === "dark" || attr === "light") {
      return attr;
    }
  }
  return lerTemaSalvo();
}

export function aplicarTema(tema) {
  const normalizado = tema === "dark" ? "dark" : "light";
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = normalizado;
    document.documentElement.style.colorScheme = normalizado;
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CHAVE_TEMA, normalizado);
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(
      new CustomEvent(EVENTO_TEMA, { detail: { theme: normalizado } })
    );
  }
  return normalizado;
}

export function alternarTema() {
  const atual = obterTemaAtual();
  return aplicarTema(atual === "dark" ? "light" : "dark");
}

export function inicializarTema() {
  return aplicarTema(lerTemaSalvo());
}
